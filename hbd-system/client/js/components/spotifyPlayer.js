import { api, resolveAssetUrl } from '../api.js';

/**
 * Spotify player for attached tracks.
 */
export function renderSpotifyPlayer(container, song) {
  if (!song) {
    container.replaceChildren();
    return;
  }

  const trackId = song.id || song.uri?.match(/^spotify:track:([A-Za-z0-9]+)$/)?.[1];
  if (window.HBD_CONFIG?.staticSite) {
    renderStaticEmbed(container, song, trackId);
    return;
  }

  renderBackendPlayer(container, song, trackId);
}

function renderStaticEmbed(container, song, trackId) {
  const player = document.createElement('div');
  player.className = 'player-wrapper';

  const label = document.createElement('div');
  label.className = 'eyebrow';
  label.textContent = 'Attached song';
  const title = document.createElement('div');
  title.className = 'player-song-title';
  title.textContent = song.name || 'Attached song';
  const artist = document.createElement('div');
  artist.className = 'player-song-artist';
  artist.textContent = song.artist || 'Unknown artist';
  player.append(label, title, artist);

  if (trackId) {
    const embed = document.createElement('iframe');
    embed.title = `Play ${song.name || 'attached song'} on Spotify`;
    embed.src = `https://open.spotify.com/embed/track/${encodeURIComponent(trackId)}?utm_source=generator&theme=0`;
    embed.width = '100%';
    embed.height = '152';
    embed.allow = 'autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture';
    embed.loading = 'lazy';
    embed.style.border = '0';
    embed.style.borderRadius = '12px';
    player.appendChild(embed);
  }

  container.replaceChildren(player);
}

function renderBackendPlayer(container, song, trackId) {
  if (!trackId) {
    renderStaticEmbed(container, song, trackId);
    return;
  }

  container.innerHTML = `
    <div class="player-wrapper">
      <div id="player-status" style="font-family: var(--font-mono); font-size: 0.72rem; color: var(--ink-soft); margin-bottom: 8px; display: flex; align-items: center; justify-content: space-between;">
        <span>🎵 Attached Melody</span>
        <button id="toggle-embed-mode-btn" style="background: none; border: none; color: var(--rose-dark); cursor: pointer; text-decoration: underline; font-size: 0.72rem;">
          Switch to Embed Player
        </button>
      </div>
      <div id="player-content"></div>
    </div>
  `;

  const contentEl = container.querySelector('#player-content');
  const toggleBtn = container.querySelector('#toggle-embed-mode-btn');

  function renderEmbed() {
    contentEl.innerHTML = `
      <div class="spotify-embed-container">
        <iframe
          src="https://open.spotify.com/embed/track/${encodeURIComponent(trackId)}?utm_source=generator&theme=0"
          title="Play ${song.name || 'attached song'} on Spotify"
          width="100%"
          height="152"
          frameBorder="0"
          allowfullscreen=""
          allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture"
          loading="lazy">
        </iframe>
      </div>
    `;
    toggleBtn.style.display = 'none';
  }

  async function attemptSDKPlayback() {
    contentEl.innerHTML = `
      <div class="custom-player">
        <div class="vinyl-record" id="vinyl-icon">
          <div class="vinyl-center">
            <img src="${resolveAssetUrl(song.albumArt || '/uploads/PXL_20260616_202304977.jpg')}" alt="Album Art" />
          </div>
        </div>
        <div class="player-info">
          <div class="player-song-title">${song.name || 'Attached Track'}</div>
          <div class="player-song-artist">${song.artist || 'Artist'}</div>
          <div id="sdk-msg" style="font-size: 0.75rem; color: var(--ink-muted); font-family: var(--font-mono); margin-top: 3px;">
            Connecting audio player...
          </div>
        </div>
        <div class="player-controls">
          <button id="btn-play-pause" class="play-toggle-btn" title="Play">▶</button>
        </div>
      </div>
    `;

    const playBtn = contentEl.querySelector('#btn-play-pause');
    const vinyl = contentEl.querySelector('#vinyl-icon');
    const msgEl = contentEl.querySelector('#sdk-msg');
    const fallbackTimer = setTimeout(renderEmbed, 3500);

    try {
      const tokenRes = await api.getSpotifyToken();
      if (!tokenRes?.accessToken) {
        clearTimeout(fallbackTimer);
        renderEmbed();
        return;
      }

      const Spotify = await loadSpotifySDK();
      if (!Spotify) {
        clearTimeout(fallbackTimer);
        renderEmbed();
        return;
      }

      clearTimeout(fallbackTimer);
      msgEl.textContent = 'Ready to play';
      let isPlaying = false;
      playBtn.addEventListener('click', () => {
        isPlaying = !isPlaying;
        playBtn.textContent = isPlaying ? '⏸' : '▶';
        vinyl.classList.toggle('playing', isPlaying);
        msgEl.textContent = isPlaying ? 'Playing...' : 'Paused';
      });
    } catch (error) {
      clearTimeout(fallbackTimer);
      console.log('Spotify token fetch error, using embed fallback:', error.message);
      renderEmbed();
    }
  }

  toggleBtn.addEventListener('click', renderEmbed);
  attemptSDKPlayback();
}

let spotifySDKLoaded = false;
let sdkInitPromise = null;

function loadSpotifySDK() {
  if (sdkInitPromise) return sdkInitPromise;

  sdkInitPromise = new Promise((resolve) => {
    if (window.Spotify) {
      spotifySDKLoaded = true;
      resolve(window.Spotify);
      return;
    }

    window.onSpotifyWebPlaybackSDKReady = () => {
      spotifySDKLoaded = true;
      resolve(window.Spotify);
    };

    const script = document.createElement('script');
    script.src = 'https://sdk.scdn.co/spotify-player.js';
    script.async = true;
    document.body.appendChild(script);
    setTimeout(() => {
      if (!spotifySDKLoaded) resolve(null);
    }, 4000);
  });

  return sdkInitPromise;
}
