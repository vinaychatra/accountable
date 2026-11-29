// Mockup B: the top bar shared by its pages.
window.B = {
  topbar(current) {
    const items = [
      ['dashboard', 'Dashboard'], ['orgs', 'Organizations'], ['contacts', 'Contacts'], ['deals', 'Deals'], ['pipeline', 'Pipeline'],
    ];
    document.getElementById('topbar').innerHTML = `
      <div class="wordmark">${M.mark(26)}Accountable</div>
      <nav aria-label="Main">${items.map(([k, l]) =>
        `<a href="#" class="${k === current ? 'on' : ''}" ${k === current ? 'aria-current="page"' : ''}>${l}</a>`).join('')}</nav>
      <button class="btn btn-primary">${M.icon('plus', 16)}New deal</button>`;
  },
};
