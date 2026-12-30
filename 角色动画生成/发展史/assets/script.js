(function () {
    'use strict';

    var THEME_KEY = 'tutorial-theme';

    function readTheme() {
        return document.documentElement.getAttribute('data-theme') === 'dark' ? 'dark' : 'light';
    }

    function paintButtons(theme) {
        document.querySelectorAll('[data-theme-toggle]').forEach(function (btn) {
            var next = theme === 'dark' ? '浅色' : '深色';
            btn.textContent = next;
            btn.setAttribute('aria-pressed', theme === 'dark' ? 'true' : 'false');
            btn.setAttribute('aria-label', '切换到' + next + '主题');
            btn.title = '切换到' + next + '主题';
        });
    }

    function setTheme(theme) {
        document.documentElement.setAttribute('data-theme', theme);
        try { localStorage.setItem(THEME_KEY, theme); } catch (e) { /* 隐私模式下不可写，忽略 */ }
        paintButtons(theme);
        renderMermaid();
        renderECharts();
    }

    // Mermaid：按当前主题渲染；切换主题时用保存的源码重绘。
    // 用底层 mermaid.render() 逐图生成再写回容器，不用 mermaid.run()——
    // run() 重绘多图时会把 SVG 错误地堆进第一个容器
    var mermaidSeq = 0;
    function renderMermaid() {
        if (!window.mermaid) return;
        var nodes = Array.prototype.slice.call(document.querySelectorAll('.mermaid'));
        if (!nodes.length) return;
        window.mermaid.initialize({
            startOnLoad: false,
            theme: readTheme() === 'dark' ? 'dark' : 'default',
            securityLevel: 'loose',
            flowchart: { useMaxWidth: false, htmlLabels: true, curve: 'basis' },
            sequence: { useMaxWidth: false }
        });
        var seq = ++mermaidSeq;
        nodes.forEach(function (n, i) {
            if (!n.hasAttribute('data-src')) n.setAttribute('data-src', n.textContent);
            var src = n.getAttribute('data-src');
            var rid = 'mmd-' + seq + '-' + i;
            window.mermaid.render(rid, src).then(function (out) {
                n.innerHTML = out.svg;
                n.setAttribute('data-processed', 'true');
            }).catch(function () {
                // 解析失败：回退为可读源码，并清掉 mermaid 残留的临时节点
                n.textContent = src;
                n.removeAttribute('data-processed');
                var stale = document.getElementById('d' + rid);
                if (stale) stale.remove();
            });
        });
    }

    // ECharts：读取当前主题令牌解析成具体颜色注入 option；切换主题时销毁重建。
    // 页面只写数据与结构（JSON），不写任何颜色字面值
    var echartsInstances = [];

    function cssVar(name) {
        return getComputedStyle(document.documentElement).getPropertyValue(name).trim();
    }

    function deepMerge(base, over) {
        var out = Array.isArray(base) ? base.slice() : Object.assign({}, base);
        Object.keys(over || {}).forEach(function (k) {
            var b = out[k], o = over[k];
            if (b && o && typeof b === 'object' && typeof o === 'object' && !Array.isArray(b) && !Array.isArray(o)) {
                out[k] = deepMerge(b, o);
            } else {
                out[k] = o;
            }
        });
        return out;
    }

    function fillChartTheme(opt) {
        var base = {
            backgroundColor: 'transparent',
            color: [cssVar('--primary'), cssVar('--callout-warning-bar'), cssVar('--callout-tip-bar'),
                    cssVar('--callout-danger-bar'), cssVar('--badge-adv-fg'), cssVar('--note-bar')],
            textStyle: { color: cssVar('--text') },
            title: { textStyle: { color: cssVar('--text-strong') }, subtextStyle: { color: cssVar('--text-muted') } },
            legend: { textStyle: { color: cssVar('--text') },
                      // type:'scroll' 的页码（如 1/4）和翻页箭头用的是库默认色，必须一起接管
                      pageTextStyle: { color: cssVar('--text-muted') },
                      pageIconColor: cssVar('--primary'),
                      pageIconInactiveColor: cssVar('--border') },
            tooltip: { backgroundColor: cssVar('--bg-surface'), borderColor: cssVar('--border'), textStyle: { color: cssVar('--text') } }
        };
        var o = deepMerge(base, opt);
        ['xAxis', 'yAxis'].forEach(function (key) {
            if (!o[key]) return;
            var axes = Array.isArray(o[key]) ? o[key] : [o[key]];
            axes.forEach(function (a) {
                a.axisLine = a.axisLine || {};
                a.axisLine.lineStyle = a.axisLine.lineStyle || {};
                a.axisLine.lineStyle.color = a.axisLine.lineStyle.color || cssVar('--border');
                a.axisLabel = a.axisLabel || {};
                a.axisLabel.color = a.axisLabel.color || cssVar('--text-muted');
                a.splitLine = a.splitLine || {};
                a.splitLine.lineStyle = a.splitLine.lineStyle || {};
                a.splitLine.lineStyle.color = a.splitLine.lineStyle.color || cssVar('--border-soft');
                a.nameTextStyle = a.nameTextStyle || {};
                a.nameTextStyle.color = a.nameTextStyle.color || cssVar('--text-muted');
            });
        });
        if (o.radar) {
            var r = o.radar;
            r.axisName = r.axisName || {};
            r.axisName.color = r.axisName.color || cssVar('--text-muted');
            r.axisLine = r.axisLine || {};
            r.axisLine.lineStyle = r.axisLine.lineStyle || {};
            r.axisLine.lineStyle.color = r.axisLine.lineStyle.color || cssVar('--border');
            r.splitLine = r.splitLine || {};
            r.splitLine.lineStyle = r.splitLine.lineStyle || {};
            r.splitLine.lineStyle.color = r.splitLine.lineStyle.color || cssVar('--border-soft');
            r.splitArea = r.splitArea || { show: false };
        }
        var series = o.series ? (Array.isArray(o.series) ? o.series : [o.series]) : [];
        series.forEach(function (s) {
            var needsLabel = ['pie', 'sankey', 'graph', 'tree', 'funnel'].indexOf(s.type) >= 0;
            if (needsLabel || s.label) {
                s.label = s.label || {};
                s.label.color = s.label.color || cssVar('--text');
            }
            if (s.type === 'graph' || s.type === 'tree') {
                s.lineStyle = s.lineStyle || {};
                s.lineStyle.color = s.lineStyle.color || cssVar('--border');
            }
            if (s.type === 'pie') {
                s.itemStyle = s.itemStyle || {};
                s.itemStyle.borderColor = s.itemStyle.borderColor || cssVar('--bg-surface');
            }
        });
        return o;
    }

    function renderECharts() {
        if (!window.echarts) return;
        echartsInstances.forEach(function (c) { c.dispose(); });
        echartsInstances = [];
        document.querySelectorAll('.echart[data-spec]').forEach(function (el) {
            var specEl = document.getElementById(el.getAttribute('data-spec'));
            if (!specEl) return;
            var opt;
            try { opt = JSON.parse(specEl.textContent); } catch (e) { return; } // JSON 非法时保留兜底文字
            el.innerHTML = '';
            // 容器没有高度时 ECharts 会画出一张 0 高的图（看不见但不报错），兜一个默认值
            if (!el.offsetHeight) el.style.height = '360px';
            var chart = window.echarts.init(el, null, { renderer: 'svg' });
            chart.setOption(fillChartTheme(opt));
            echartsInstances.push(chart);
        });
    }

    window.addEventListener('resize', function () {
        echartsInstances.forEach(function (c) { c.resize(); });
    });

    // 兜底：某个页面漏写按钮时自动补一个，保证全站都能切换
    function ensureToggle() {
        if (document.querySelector('[data-theme-toggle]')) return;
        var bar = document.createElement('div');
        bar.className = 'page-toolbar';
        var btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'theme-toggle';
        btn.setAttribute('data-theme-toggle', '');
        bar.appendChild(btn);
        document.body.insertBefore(bar, document.body.firstChild);
    }

    document.addEventListener('DOMContentLoaded', function () {
        ensureToggle();
        paintButtons(readTheme());
        renderMermaid();
        renderECharts();

        document.querySelectorAll('[data-theme-toggle]').forEach(function (btn) {
            btn.addEventListener('click', function () {
                setTheme(readTheme() === 'dark' ? 'light' : 'dark');
            });
        });

        // 代码块复制按钮
        document.querySelectorAll('pre code').forEach(function (block) {
            var button = document.createElement('button');
            button.className = 'copy-button';
            button.type = 'button';
            button.textContent = '复制';
            button.setAttribute('aria-label', '复制代码到剪贴板');
            button.addEventListener('click', function () {
                navigator.clipboard.writeText(block.textContent);
                button.textContent = '已复制!';
                setTimeout(function () { button.textContent = '复制'; }, 2000);
            });
            block.parentElement.appendChild(button);
        });

        // 标签页切换
        document.querySelectorAll('.tabs').forEach(function (tabGroup) {
            var buttons = tabGroup.querySelectorAll('.tab-buttons button');
            var contents = tabGroup.querySelectorAll('.tab-content');
            buttons.forEach(function (button, index) {
                button.addEventListener('click', function () {
                    buttons.forEach(function (b) {
                        b.classList.remove('active');
                        b.setAttribute('aria-selected', 'false');
                    });
                    contents.forEach(function (c) { c.classList.remove('active'); });
                    button.classList.add('active');
                    button.setAttribute('aria-selected', 'true');
                    if (contents[index]) contents[index].classList.add('active');
                });
            });
        });
    });
})();
