/**
 * Renders attached song details without loading an external player.
 */
export function renderSongDetails(container, song) {
  if (!song) {
    container.replaceChildren();
    return;
  }

  const details = document.createElement('div');
  details.className = 'player-wrapper';

  const label = document.createElement('div');
  label.className = 'eyebrow';
  label.textContent = 'Attached song';

  const title = document.createElement('div');
  title.className = 'player-song-title';
  title.textContent = song.name || 'Unknown track';

  const artist = document.createElement('div');
  artist.className = 'player-song-artist';
  artist.textContent = song.artist || 'Unknown artist';

  details.append(label, title, artist);
  container.replaceChildren(details);
}
