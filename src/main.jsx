import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { AuthProvider } from './context/AuthContext'
import { BranchProvider } from './context/BranchContext'
import { CurrencyProvider } from './context/CurrencyContext'
import { RegionProvider } from './context/RegionContext'
import { LanguageProvider } from './context/LanguageContext'
import './styles/tokens.css'
import './index.css'
import './styles/layout.css'
import './styles/premium.css'
import App from './App.jsx'

// Canonical Domain Enforcement: Redirect www.cliksbusiness.com -> cliksbusiness.com
// Browsers treat www and non-www as separate origins, meaning localStorage (auth tokens)
// is isolated. This automatic redirect ensures users stay in their logged-in session.
if (typeof window !== 'undefined' && window.location.hostname === 'www.cliksbusiness.com') {
  window.location.replace(`https://cliksbusiness.com${window.location.pathname}${window.location.search}${window.location.hash}`);
}

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: (failureCount, error) => {
        const status = error?.response?.status || error?.status;
        if (status === 401 || status === 403) return false; // Suppress auth retry loops
        return failureCount < 1;
      },

      refetchOnWindowFocus: false,
    },
  },
})

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <BranchProvider>
          <CurrencyProvider>
            <RegionProvider>
              <LanguageProvider>
                <App />
              </LanguageProvider>
            </RegionProvider>
          </CurrencyProvider>
        </BranchProvider>
      </AuthProvider>
    </QueryClientProvider>
  </StrictMode>,
)
