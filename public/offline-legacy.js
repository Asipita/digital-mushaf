async function openPlace() {
  const url = new URL(window.location.href)
  const chapter = /^\/([1-9]\d{0,2})$/.exec(url.pathname)?.[1] ?? url.searchParams.get('surah')
  const ayah = /^#ayah-([1-9]\d{0,2})$/.exec(url.hash)?.[1] ?? url.searchParams.get('ayah') ?? '1'
  try {
    const response = await fetch('/offline-ayahs.json')
    if (!response.ok) throw new Error()
    const pages = await response.json()
    const page = pages[`${chapter}:${ayah}`]
    if (!Number.isInteger(page) || page < 1 || page > 604) throw new Error()
    window.location.replace(`/page/${page}#ayah-${chapter}-${ayah}`)
  } catch {
    document.querySelector('h1').textContent = 'Saved place unavailable'
    document.getElementById('place-status').textContent = 'This reference could not be found in your offline download. Your bookmark is still saved.'
  }
}
void openPlace()
