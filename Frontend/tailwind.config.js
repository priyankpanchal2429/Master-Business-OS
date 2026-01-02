/** @type {import('tailwindcss').Config} */
export default {
    content: [
        "./index.html",
        "./src/**/*.{js,ts,jsx,tsx}",
    ],
    theme: {
        extend: {
            colors: {
                primary: 'var(--primary)',
                'primary-hover': 'var(--primary-hover)',
                'bg-app': 'var(--bg-app)',
                'bg-card': 'var(--bg-card)',
            },
            borderRadius: {
                DEFAULT: 'var(--radius)',
            }
        },
    },
    plugins: [],
}
