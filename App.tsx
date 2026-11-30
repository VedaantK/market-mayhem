import React from 'react';
import { ScrollView, View, ActivityIndicator } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { useFonts } from 'expo-font';
import { LuckiestGuy_400Regular } from '@expo-google-fonts/luckiest-guy';
import { Fredoka_500Medium, Fredoka_600SemiBold, Fredoka_700Bold } from '@expo-google-fonts/fredoka';
import { GameProvider, useGame } from './src/state/GameContext';
import { Toast, Btn } from './src/ui/kit';
import { C } from './src/ui/theme';
import { HomeScreen, HelpScreen, StatsScreen } from './src/screens/HomeScreens';
import { ShopScreen } from './src/screens/ShopScreen';
import { BetsScreen } from './src/screens/BetsScreen';
import { SimScreen } from './src/screens/SimScreen';
import { ResultScreen, GameOverScreen } from './src/screens/ResultScreens';

function Router() {
  const { screen, run, ready, toast, clearToast, setScreen, act } = useGame();
  // A new key per screen remounts the ScrollView, so each screen starts at the top.
  const key = screen === 'game' ? `game-${run?.phase}-${run?.week}` : screen;

  if (!ready) return <ActivityIndicator style={{ marginTop: 80 }} color={C.ink} />;

  let body: React.ReactNode;
  if (screen === 'stats') body = <StatsScreen />;
  else if (screen === 'help') body = <HelpScreen />;
  else if (screen === 'game' && run) {
    body = {
      shop: <ShopScreen />,
      bets: <BetsScreen />,
      sim: <SimScreen />,
      result: <ResultScreen />,
      gameover: <GameOverScreen />,
    }[run.phase];
  } else body = <HomeScreen />;

  const canGoBack = screen === 'game' && run?.phase === 'bets';
  return (
    <View style={{ flex: 1 }}>
      <ScrollView key={key} contentContainerStyle={{ padding: 16, paddingBottom: 60 }}>
        {body}
        {canGoBack && (
          <Btn style={{ marginTop: 10 }} small label="← Back to shop" color={C.paper} onPress={() => act((s) => ({ ...s, phase: 'shop' }))} />
        )}
        {screen === 'game' && run?.phase !== 'gameover' && (
          <Btn style={{ marginTop: 10 }} small label="🏠 Home (progress is saved)" color={C.paper} onPress={() => setScreen('home')} />
        )}
      </ScrollView>
      <Toast message={toast} onDone={clearToast} />
    </View>
  );
}

export default function App() {
  const [loaded, error] = useFonts({ LuckiestGuy_400Regular, Fredoka_500Medium, Fredoka_600SemiBold, Fredoka_700Bold });
  return (
    <SafeAreaProvider>
      <SafeAreaView style={{ flex: 1, backgroundColor: C.bg }}>
        <StatusBar style="dark" />
        {!loaded && !error ? (
          <ActivityIndicator style={{ marginTop: 80 }} color={C.ink} />
        ) : (
          <GameProvider>
            <Router />
          </GameProvider>
        )}
      </SafeAreaView>
    </SafeAreaProvider>
  );
}
