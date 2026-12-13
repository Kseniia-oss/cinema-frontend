export function loginDestination() {
  const path = new URLSearchParams(location.search).get('next') || ''
  return /^\/(profile|support|catalog|favorites|subscription(?:\/success)?|movies\/[\w-]+)(?:\?[^#]*)?$/.test(path) ? path : '/'
}
