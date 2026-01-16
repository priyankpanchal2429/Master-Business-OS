# Deployment Guide - Master Business OS

## Production Deployment Checklist

### Frontend Deployment

#### Required Environment Variables

**Critical**: The following environment variables **MUST** be set in your hosting platform (Vercel/Netlify/Render):

| Variable | Value | Description |
|----------|-------|-------------|
| `VITE_API_BASE_URL` | `https://your-backend-url.com/api` | Production backend API URL |

#### Deployment Steps

1. **Local Build Test** (Always test before deploying)
   ```bash
   cd Frontend
   npm run build
   npm run preview
   ```
   - Visit `http://localhost:4173`
   - Verify fonts load correctly
   - Check all pages render properly
   - Verify no console errors

2. **Set Environment Variables** in your hosting platform:
   - **Vercel**: Settings → Environment Variables
   - **Netlify**: Site Settings → Build & Deploy → Environment
   - **Render**: Environment → Environment Variables

3. **Deploy**
   ```bash
   git add .
   git commit -m "Production updates"
   git push origin main
   ```

4. **Post-Deployment Verification**
   - [ ] Visit production URL
   - [ ] Check Network tab for font loading (Inter font should load from Google Fonts)
   - [ ] Verify UI matches localhost exactly
   - [ ] Test API connectivity
   - [ ] Check console for errors
   - [ ] Test on multiple browsers (Chrome, Firefox, Safari)

---

### Backend Deployment

#### Required Environment Variables

| Variable | Example | Description |
|----------|---------|-------------|
| `DATABASE_URL` | `postgresql://user:pass@host:5432/db` | PostgreSQL connection string |
| `JWT_SECRET` | `your-super-secret-key-here` | JWT signing secret (min 32 chars) |
| `JWT_REFRESH_SECRET` | `another-secret-key-here` | JWT refresh token secret |
| `NODE_ENV` | `production` | Environment mode |
| `PORT` | `5001` | Server port |
| `FRONTEND_URL` | `https://your-frontend.vercel.app` | Frontend URL for CORS |

#### Deployment Steps

1. **Database Setup**
   - Ensure PostgreSQL database is created and accessible
   - Run migrations if needed

2. **Set Environment Variables** in hosting platform

3. **Deploy Backend**
   ```bash
   git push origin main
   ```

4. **Verify Backend Health**
   ```bash
   curl https://your-backend-url.com/api/health
   ```

---

## Troubleshooting

### Issue: Backend Unreachable

**Symptoms**: "Network error: Server unreachable" in production

**Solutions**:
1. Verify `VITE_API_BASE_URL` is set correctly in frontend hosting
2. Check backend is running and accessible
3. Verify CORS is configured with correct frontend URL
4. Check backend logs for errors

### Issue: Fonts Not Loading

**Symptoms**: Site uses system fonts instead of Inter

**Solutions**:
1. Check Network tab - ensure Google Fonts requests succeed
2. Verify `index.html` has Google Fonts links
3. Check Content Security Policy (CSP) allows Google Fonts
4. Clear browser cache and hard reload

### Issue: UI Looks Different in Production

**Symptoms**: Layout, colors, or spacing differs from localhost

**Solutions**:
1. Run `npm run build && npm run preview` locally to test production build
2. Check browser console for missing CSS imports
3. Verify all CSS files are in the build output (`dist/assets/`)
4. Ensure Tailwind content paths include all component files

### Issue: 404 on Refresh

**Symptoms**: Refreshing a page in production shows 404

**Solutions**:
- **Vercel**: Add `vercel.json`:
  ```json
  {
    "rewrites": [{ "source": "/(.*)", "destination": "/index.html" }]
  }
  ```
- **Netlify**: Add `_redirects` file in `public/`:
  ```
  /*    /index.html   200
  ```
- **Render**: Set "Rewrite Rules" in dashboard

---

## Performance Optimization

### Recommended Settings

1. **Enable Gzip/Brotli Compression** (usually enabled by default)
2. **Set Cache Headers** for static assets
3. **Enable CDN** (Vercel/Netlify provide this automatically)
4. **Monitor Bundle Size**
   ```bash
   npm run build
   # Check dist/ folder size
   ```

### Bundle Size Targets

- **CSS**: < 60 KB (gzipped)
- **JS**: < 150 KB (gzipped)
- **Total**: < 500 KB (initial load)

---

## Monitoring

After deployment, monitor:

- [ ] Application uptime
- [ ] API response times
- [ ] Error rates in browser console
- [ ] Database connection pool usage
- [ ] Frontend Lighthouse scores

---

## Rollback Procedure

If deployment fails:

1. **Frontend**: Revert to previous deployment in hosting dashboard
2. **Backend**: Rollback Git commit and redeploy
   ```bash
   git revert HEAD
   git push origin main
   ```

---

## Contact

For deployment issues, check:
- Frontend logs in hosting platform dashboard
- Backend logs in Render/hosting dashboard
- Database logs in PostgreSQL provider
