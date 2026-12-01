const keys = ['primary','secondary','accent','bg','surface','ink','muted','line','success','warning','error'];
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: { extend: {
    colors: Object.fromEntries(keys.map(k => [k, `rgb(var(--c-${k}) / <alpha-value>)`])),
    fontFamily: { sans: ['var(--font)'] },
    borderRadius: { card: 'var(--r-card)', btn: 'var(--r-btn)' },
    boxShadow: { card: 'var(--shadow-card)' },
  } }, plugins: [],
};
