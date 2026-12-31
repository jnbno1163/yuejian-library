/* 阅见 · 藏书馆 — 苹果审美线性图标库（SF Symbols 风格：24 网格 / 1.8 线宽 / 圆角端点）
   用法：XLI.play / XLI.pause …（返回内联 SVG 字符串） */
(function (global) {
  'use strict';
  var S = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">';
  function o(inner) { return S + inner + '</svg>'; }
  global.XLI = {
    play: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.4c0-.9 1-1.5 1.8-1l10.2 6.6c.7.4.7 1.6 0 2L9.8 19.6c-.8.5-1.8-.1-1.8-1z" fill="currentColor"/></svg>',
    pause: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="6.6" y="5" width="3.8" height="14" rx="1.3" fill="currentColor"/><rect x="13.6" y="5" width="3.8" height="14" rx="1.3" fill="currentColor"/></svg>',
    prev: o('<path d="M6.5 5.5v13"/><path d="M18.5 5.8v12.4L9.6 12z" fill="currentColor" stroke="none"/>'),
    next: o('<path d="M17.5 5.5v13"/><path d="M5.5 5.8v12.4L14.4 12z" fill="currentColor" stroke="none"/>'),
    back: o('<path d="M11 7l-5 5 5 5"/><path d="M18 7l-5 5 5 5"/>'),
    fwd: o('<path d="M13 7l5 5-5 5"/><path d="M6 7l5 5-5 5"/>'),
    book: o('<path d="M4 6.5A2.5 2.5 0 0 1 6.5 4H20v15H6.5A2.5 2.5 0 0 0 4 21.5z"/><path d="M4 19a2.5 2.5 0 0 1 2.5-2.5H20"/>'),
    headphones: o('<path d="M4 14v-2a8 8 0 0 1 16 0v2"/><rect x="3" y="14" width="4" height="6" rx="2"/><rect x="17" y="14" width="4" height="6" rx="2"/>'),
    sparkle: o('<path d="M11 3l1.7 4.8L17.5 9.5l-4.8 1.7L11 16l-1.7-4.8L4.5 9.5l4.8-1.7z"/><path d="M18.5 15l.8 2.1 2.1.8-2.1.8-.8 2.1-.8-2.1-2.1-.8 2.1-.8z"/>'),
    star: o('<path d="M12 3.2l2.7 5.5 6 .9-4.3 4.2 1 6-5.4-2.9-5.4 2.9 1-6L3.3 9.6l6-.9z"/>'),
    starFill: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3.2l2.7 5.5 6 .9-4.3 4.2 1 6-5.4-2.9-5.4 2.9 1-6L3.3 9.6l6-.9z" fill="currentColor"/></svg>',
    arrow: o('<path d="M5 12h14M13 6l6 6-6 6"/>'),
    download: o('<path d="M12 4v11M7.5 10.5L12 15l4.5-4.5M5 20h14"/>'),
    share: o('<path d="M12 15V4M8 7.5L12 3.5l4 4"/><path d="M5 12v6.5A1.5 1.5 0 0 0 6.5 20h11a1.5 1.5 0 0 0 1.5-1.5V12"/>'),
    check: o('<path d="M5 12.5l4.5 4.5L19 7.5"/>'),
    quote: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M10 7.5C6.8 8.8 5 11.3 5 14.6c0 1.6 1 2.9 2.6 2.9 1.4 0 2.5-1 2.5-2.5 0-1.4-1-2.4-2.4-2.4-.1 0-.3 0-.4.1.3-1.2 1.3-2.3 3-3.1zM19.4 7.5c-3.2 1.3-5 3.8-5 7.1 0 1.6 1 2.9 2.6 2.9 1.4 0 2.5-1 2.5-2.5 0-1.4-1-2.4-2.4-2.4-.1 0-.3 0-.4.1.3-1.2 1.3-2.3 3-3.1z" fill="currentColor"/></svg>'
  };
})(window);
