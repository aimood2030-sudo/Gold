import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import AppShell from "@/components/AppShell";
import ErrorBoundary from "@/components/ErrorBoundary";
import { MarketProvider } from "@/contexts/MarketContext";
import { ThemeProvider } from "@/contexts/ThemeContext";
import { Route, Switch } from "wouter";
import Calculator from "@/pages/Calculator";
import Home from "@/pages/Home";
import More from "@/pages/More";
import NotFound from "@/pages/NotFound";
import News from "@/pages/News";
import Prices from "@/pages/Prices";

function Router() {
  return (
    <Switch>
      <Route path="/" component={Home} />
      <Route path="/prices" component={Prices} />
      <Route path="/calculator" component={Calculator} />
      <Route path="/news" component={News} />
      <Route path="/more" component={More} />
      <Route path="/404" component={NotFound} />
      <Route component={NotFound} />
    </Switch>
  );
}

// Dark, gold-accented neo-finance identity. The theme is fixed dark: the app
// has a single dark professional look, so the theme switch stays off.
function App() {
  return (
    <ErrorBoundary>
      <ThemeProvider defaultTheme="dark">
        <TooltipProvider>
          <MarketProvider>
            <Toaster position="top-center" richColors closeButton />
            <AppShell>
              <Router />
            </AppShell>
          </MarketProvider>
        </TooltipProvider>
      </ThemeProvider>
    </ErrorBoundary>
  );
}

export default App;
