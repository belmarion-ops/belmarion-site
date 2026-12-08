for (const link of document.querySelectorAll('a[target="_top"]')) {
  link.addEventListener('click', event => {
    if (window.parent === window) return;
    event.preventDefault();
    window.parent.postMessage('belmarion-preview:dashboard', window.location.origin);
  });
}
