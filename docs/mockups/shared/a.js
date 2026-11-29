// Mockup A: the sidebar shared by its pages.
window.A = {
  sidebar(current) {
    const items = [
      ['dashboard', 'Dashboard'], ['orgs', 'Organizations'], ['contacts', 'Contacts'], ['deals', 'Deals'], ['pipeline', 'Pipeline'],
    ];
    document.getElementById('side').innerHTML = `
      <div class="wordmark">${M.mark(28)}Accountable</div>
      <nav aria-label="Main">${items.map(([k, l]) =>
        `<a href="#" class="${k === current ? 'on' : ''}" ${k === current ? 'aria-current="page"' : ''}>${M.icon(k, 19)}${l}</a>`).join('')}
      </nav>`;
  },
};
