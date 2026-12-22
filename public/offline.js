const retry = () => {
  if (window.location.pathname === '/offline.html') window.location.assign('/')
  else window.location.reload()
}
document.getElementById('retry')?.addEventListener('click', retry)
// This script runs only on the connection notice, never on a reading page.
window.addEventListener('online', retry)
