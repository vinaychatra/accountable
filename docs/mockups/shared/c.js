// Mockup C: the icon rail shared by its pages.
window.C = {
  rail(current) {
    const items = [
      ['dashboard', 'Dashboard'], ['orgs', 'Organizations'], ['contacts', 'Contacts'], ['deals', 'Deals'], ['pipeline', 'Pipeline'],
    ];
    document.getElementById('rail').innerHTML = `
      <div title="Accountable">${M.mark(34)}</div>
      <nav aria-label="Main">${items.map(([k, l]) =>
        `<a href="#" class="${k === current ? 'on' : ''}" ${k === current ? 'aria-current="page"' : ''}><span class="ib">${M.icon(k, 20)}</span>${l}</a>`).join('')}</nav>`;
  },
};
