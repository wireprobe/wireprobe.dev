// Everything about the site that changes without a redesign. Edit here, then run
// `node build.mjs` and commit the result in public/.

const REPO = 'https://github.com/wireprobe/wireprobe';
const COMPANION = 'https://github.com/wireprobe/companion';

export default {
  // The site's own address, for the few places that must name it in full (the social preview).
  url: 'https://wireprobe.dev',

  links: {
    repo: REPO,
    companion: COMPANION,
    docs: `${REPO}/tree/main/docs`,
    issues: `${REPO}/issues`,
    installFromSource: `${REPO}/blob/main/docs/installation.md#from-source`,
    privacyDoc: `${REPO}/blob/main/docs/privacy.md`,
    // Where a relative link inside src/privacy.md points: its neighbours in the extension's docs.
    privacyNeighbours: `${REPO}/blob/main/docs/`,
  },

  // The two store buttons. Each store goes live on its own: set `live: true` and its listing's
  // address. While a store is not live its button says "in review" and links nowhere.
  stores: [
    { name: 'Chrome Web Store', add: 'Add to Chrome', live: true, url: 'https://chromewebstore.google.com/detail/dhilkkojoefhemjjpbfgimelhdkiikbe' },
    { name: 'Firefox Add-ons', add: 'Add to Firefox', live: true, url: 'https://addons.mozilla.org/firefox/addon/wireprobe/' },
  ],

  // The year in the footer's copyright line.
  year: 2026,

  // Who publishes Wireprobe: one sentence for the footer, or empty to show nothing.
  publisher: '',

  // The sponsor link in the footer: off until there is somewhere for it to lead.
  sponsor: { live: false, url: '', label: 'Sponsor Wireprobe' },
};
