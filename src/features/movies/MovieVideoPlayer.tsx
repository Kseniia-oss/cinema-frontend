import SecureMovieVideoPlayer from './SecureMovieVideoPlayer'

export default function MovieVideoPlayer(props: { movieId: string; autoOpen?: boolean; level: number }) {
  return <SecureMovieVideoPlayer {...props} />
}
