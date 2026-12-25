// Deployment settings. Safe to be public: no secrets belong here.
export const CONFIG = {
  api: '',        // URL of server/worker.js if you deploy it, e.g. 'https://bastoff-scores.example.workers.dev'
  shareUrl: 'https://claude.ai/artifact/Rp5zTdbS4dECXaerZYcriE',   // canonical public URL used by "Challenge a friend"; blank = this page's own address
  tilt: false,    // true offers phone tilt steering. On claude.ai that also needs the `motion` capability, which can block public sharing
};
