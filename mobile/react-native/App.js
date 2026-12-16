import React, { useEffect, useState } from 'react';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { View, StyleSheet } from 'react-native';
import LoginScreen from './src/screens/LoginScreen';
import HomeScreen from './src/screens/HomeScreen';
import PracticeArenaScreen from './src/screens/PracticeArenaScreen';
import EvaluationReportScreen from './src/screens/EvaluationReportScreen';
import HistoryScreen from './src/screens/HistoryScreen';
import ProfileScreen from './src/screens/ProfileScreen';
import MobileTabBar from './src/components/MobileTabBar';
import { modeKeyForRoleType } from './src/constants/theme';
import { ThemeProvider, useTheme } from './src/constants/ThemeContext';
import { apiService, clearAuthToken, getAuthToken, setUnauthorizedHandler } from './src/services/apiService';
import { showAlert } from './src/utils/dialog';

function AppContent() {
  const { colors } = useTheme();
  const [currentScreen, setCurrentScreen] = useState('login'); // 'login' | 'home' | 'practice' | 'report'
  const [activeTab, setActiveTab] = useState('practice');
  const [homeStep, setHomeStep] = useState(1);
  const [currentUser, setCurrentUser] = useState(null);
  const [activeSession, setActiveSession] = useState(null);
  const [finalReport, setFinalReport] = useState(null);

  const handleLoginSuccess = (user) => {
    setCurrentUser(user);
    setActiveTab('practice');
    setCurrentScreen('home');
  };

  const handleStartPractice = (sessionData) => {
    setActiveSession(sessionData);
    setCurrentScreen('practice');
  };

  const handleFinishSession = (reportData) => {
    setFinalReport(reportData);
    setCurrentScreen('report');
  };

  const handleOpenHistorySession = (session) => {
    const examReport = session.feedback_notes?.exam_report || session.report || null;
    const coachReport = session.feedback_notes?.coach_report || session.coach_report || null;
    setActiveSession({
      sessionId: session.id,
      role: session.ai_role || session.aiRole || null,
    });
    setFinalReport({
      ...session,
      report: examReport,
      coach_report: coachReport,
    });
    setCurrentScreen('report');
  };

  const handleBackToHome = () => {
    setActiveSession(null);
    setFinalReport(null);
    setActiveTab('practice');
    setHomeStep(1);
    setCurrentScreen('home');
  };

  const handleLogout = () => {
    clearAuthToken();
    setCurrentUser(null);
    setActiveSession(null);
    setFinalReport(null);
    setActiveTab('practice');
    setHomeStep(1);
    setCurrentScreen('login');
  };

  useEffect(() => {
    setUnauthorizedHandler(() => {
      setCurrentUser(null);
      setActiveSession(null);
      setFinalReport(null);
      setActiveTab('practice');
      setCurrentScreen('login');
      showAlert('Sesi Berakhir', 'Silakan masuk kembali ke akun VOIC Anda.');
    });

    if (getAuthToken() && !currentUser) {
      apiService.getCurrentUser()
        .then((res) => {
          if (res?.success && res?.user) {
            setCurrentUser(res.user);
            setCurrentScreen('home');
          }
        })
        .catch(() => {});
    }
  }, []);

  // Ruang panggilan dan rapor selalu punya header gelap, jadi ikon status bar tetap terang di sana.
  const alwaysDarkScreen = currentScreen === 'practice' || currentScreen === 'report';
  const statusBarStyle = alwaysDarkScreen ? 'light' : colors.statusBar;
  const reportModeKey =
    activeSession?.modeKey || modeKeyForRoleType(activeSession?.role?.role_type || finalReport?.ai_role?.role_type);

  return (
    <SafeAreaProvider>
      <View style={[styles.container, { backgroundColor: colors.background }]}>
        <StatusBar style={statusBarStyle} backgroundColor={alwaysDarkScreen ? '#070B14' : colors.surface} />
        {currentScreen === 'login' && (
          <LoginScreen onLoginSuccess={handleLoginSuccess} />
        )}
        {currentScreen === 'home' && activeTab === 'practice' && (
          <HomeScreen
            user={currentUser}
            onStartPractice={handleStartPractice}
            onStepChange={setHomeStep}
          />
        )}
        {currentScreen === 'home' && activeTab === 'history' && (
          <HistoryScreen
            onSelectSession={handleOpenHistorySession}
            onStartPracticeTab={() => setActiveTab('practice')}
          />
        )}
        {currentScreen === 'home' && activeTab === 'profile' && (
          <ProfileScreen user={currentUser} onLogout={handleLogout} />
        )}
        {currentScreen === 'practice' && activeSession && (
          <PracticeArenaScreen
            sessionData={activeSession}
            onFinishSession={handleFinishSession}
            onBack={handleBackToHome}
          />
        )}
        {currentScreen === 'report' && (
          <EvaluationReportScreen
            report={finalReport}
            role={activeSession?.role}
            scenario={activeSession?.scenario}
            language={activeSession?.language || finalReport?.language || finalReport?.coach_report?.language}
            modeKey={reportModeKey}
            onPracticeAgain={handleBackToHome}
            onTryOtherScenario={handleBackToHome}
            onBackToHome={handleBackToHome}
          />
        )}
        {currentScreen === 'home' && !(activeTab === 'practice' && homeStep === 2) && (
          <MobileTabBar activeTab={activeTab} onSelectTab={setActiveTab} />
        )}
      </View>
    </SafeAreaProvider>
  );
}

export default function App() {
  return (
    <ThemeProvider>
      <AppContent />
    </ThemeProvider>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
});
