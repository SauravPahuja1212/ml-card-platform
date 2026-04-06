import { AppProvider } from './contexts/AppContext'
import { JourneyProvider } from './contexts/JourneyContext'
import { useJourneyContext } from './contexts/JourneyContext'
import { AIJourneyAdapterProvider } from './contexts/AIJourneyAdapterContext'
import { DemoToggle } from './components/demo/DemoToggle'
import { MarketSelectScreen } from './components/screens/MarketSelectScreen'
import { JourneyShell } from './components/screens/JourneyShell'
import { ConfirmationScreen } from './components/screens/ConfirmationScreen'

function AppRouter() {
  const { screen } = useJourneyContext()

  return (
    <>
      <DemoToggle />
      {screen === 'market-select' && <MarketSelectScreen />}
      {screen === 'journey' && <JourneyShell />}
      {screen === 'confirmation' && <ConfirmationScreen />}
    </>
  )
}

function App() {
  return (
    <AppProvider>
      <JourneyProvider>
        <AIJourneyAdapterProvider>
          <AppRouter />
        </AIJourneyAdapterProvider>
      </JourneyProvider>
    </AppProvider>
  )
}

export default App
