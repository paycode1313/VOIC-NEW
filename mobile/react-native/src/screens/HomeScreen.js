import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  AccessibilityInfo,
  Animated,
  View,
  Text,
  Image,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Pressable,
  KeyboardAvoidingView,
  BackHandler,
  Platform,
} from 'react-native';
import { Feather } from '@expo/vector-icons';
import * as Speech from 'expo-speech';
import { Asset } from 'expo-asset';
import {
  createAudioPlayer,
  getRecordingPermissionsAsync,
  requestRecordingPermissionsAsync,
  setAudioModeAsync,
} from 'expo-audio';
import { useCameraPermissions } from 'expo-camera';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../constants/ThemeContext';
import { apiService } from '../services/apiService';
import VoicLogo from '../components/VoicLogo';
import HeroCard from '../components/HeroCard';
import StepIndicator from '../components/StepIndicator';
import ScenarioCard, { ScenarioCardSkeleton } from '../components/ScenarioCard';
import PersonaSummaryBar from '../components/PersonaSummaryBar';
import LanguageSwitcher from '../components/LanguageSwitcher';
import PositionPicker from '../components/PositionPicker';
import ContextForm from '../components/ContextForm';
import DeviceReadinessCheck from '../components/DeviceReadinessCheck';
import StickyActionBar from '../components/StickyActionBar';
import {
  SCENARIO_METADATA,
  enrichScenarios,
  formatContextMaterial,
  getScenarioStepTwoConfig,
} from '../data/scenarios';
import { showAlert } from '../utils/dialog';
import { getPersonaSpeechOptions } from '../utils/personaVoice';
import { speechText } from '../utils/pronunciation';

function getUserInitials(name) {
  if (!name) return 'V';
  return name
    .split(' ')
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() || '')
    .join('');
}

export default function HomeScreen({ user, onStartPractice, onStepChange }) {
  const insets = useSafeAreaInsets();
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const scrollRef = useRef(null);
  const stepAnim = useRef(new Animated.Value(1)).current;

  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [modes, setModes] = useState([]);
  const [historySessions, setHistorySessions] = useState([]);
  const [playingVoiceKey, setPlayingVoiceKey] = useState(null);
  const previewPlayerRef = useRef(null);
  const [micReady, setMicReady] = useState(true);
  const [cameraPermission, requestCameraPermission] = useCameraPermissions();
  const [permissionError, setPermissionError] = useState('');
  const [reduceMotion, setReduceMotion] = useState(false);

  const [step, setStep] = useState(1); // 1 = pilih skenario, 2 = atur telepon
  const [selectedModeKey, setSelectedModeKey] = useState('wawancara');
  // Always a call, as on the web; the three-part exam remains only in the API.
  const sessionType = 'coach';
  const [language, setLanguage] = useState('id'); // 'id' | 'en'
  const [selectedTopic, setSelectedTopic] = useState('');
  const [customTopic, setCustomTopic] = useState('');
  const [isCustomTopicMode, setIsCustomTopicMode] = useState(false);
  const [topicValidationError, setTopicValidationError] = useState('');
  const [contextValues, setContextValues] = useState({});
  const [contextErrors, setContextErrors] = useState({});
  const [attachedFile, setAttachedFile] = useState(null);
  const [isStarting, setIsStarting] = useState(false);
  const [startError, setStartError] = useState('');

  useEffect(() => {
    loadModes();
  }, []);

  useEffect(() => {
    let mounted = true;
    AccessibilityInfo.isReduceMotionEnabled()
      .then((enabled) => {
        if (mounted) setReduceMotion(Boolean(enabled));
      })
      .catch(() => {});
    return () => {
      mounted = false;
    };
  }, []);

  useEffect(() => {
    onStepChange?.(step);
    scrollRef.current?.scrollTo({ y: 0, animated: false });

    if (reduceMotion) {
      stepAnim.setValue(1);
      return;
    }
    stepAnim.setValue(0);
    Animated.timing(stepAnim, {
      toValue: 1,
      duration: 220,
      useNativeDriver: true,
    }).start();
  }, [step, reduceMotion, onStepChange, stepAnim]);

  useEffect(() => {
    if (Platform.OS === 'web') {
      return undefined;
    }
    let mounted = true;
    getRecordingPermissionsAsync()
      .then((res) => {
        if (mounted && res && typeof res.granted === 'boolean') {
          setMicReady(res.granted);
        }
      })
      .catch(() => {});
    return () => {
      mounted = false;
    };
  }, []);

  const stopVoicePreview = () => {
    Speech.stop();
    if (previewPlayerRef.current) {
      try {
        previewPlayerRef.current.pause();
        previewPlayerRef.current.remove?.();
        if ('currentTime' in previewPlayerRef.current) {
          previewPlayerRef.current.currentTime = 0;
        }
      } catch (e) {}
      previewPlayerRef.current = null;
    }
  };

  useEffect(() => {
    return () => {
      stopVoicePreview();
      onStepChange?.(1);
    };
  }, []);

  // Tombol back Android: dari langkah 2 kembali ke langkah 1, bukan keluar aplikasi.
  useEffect(() => {
    if (Platform.OS !== 'android' || step !== 2) {
      return undefined;
    }
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      setStep(1);
      return true;
    });
    return () => subscription.remove();
  }, [step]);

  const loadModes = async () => {
    setIsLoading(true);
    setLoadError(false);
    try {
      const [modesRes, historyRes] = await Promise.all([
        apiService.getExamModes('id'),
        apiService.getPracticeHistory().catch(() => null),
      ]);

      if (historyRes?.success && Array.isArray(historyRes?.sessions?.data)) {
        setHistorySessions(historyRes.sessions.data);
      }

      if (modesRes.success && Array.isArray(modesRes.modes) && modesRes.modes.length > 0) {
        setModes(modesRes.modes);
        setSelectedModeKey(modesRes.modes[0].key);
        const firstTopics = modesRes.modes[0].topics_i18n?.id || modesRes.modes[0].topics || [];
        if (firstTopics.length > 0) {
          setSelectedTopic(firstTopics[0]);
        }
      } else {
        setLoadError(true);
      }
    } catch (err) {
      console.log('Error fetching exam modes:', err);
      setLoadError(true);
    } finally {
      setIsLoading(false);
    }
  };

  const selectedMode = modes.find((m) => m.key === selectedModeKey) || modes[0] || null;
  const isEn = language === 'en';

  const stepTwoConfig = useMemo(
    () => getScenarioStepTwoConfig(selectedMode, language),
    [selectedMode, language]
  );
  const topicConfig = stepTwoConfig.positionPicker;

  const enrichedScenarios = useMemo(
    () => enrichScenarios(modes, historySessions, language),
    [modes, historySessions, language]
  );

  const handleSelectMode = (mode, preferredTopic = null) => {
    stopVoicePreview();
    setPlayingVoiceKey(null);
    setSelectedModeKey(mode.key);
    setStartError('');
    setTopicValidationError('');
    setContextValues({});
    setContextErrors({});
    setAttachedFile(null);
    const pickerConfig = getScenarioStepTwoConfig(mode, language).positionPicker;
    if (preferredTopic && pickerConfig.chips.includes(preferredTopic)) {
      setSelectedTopic(preferredTopic);
      setCustomTopic('');
      setIsCustomTopicMode(false);
    } else if (preferredTopic) {
      setSelectedTopic('');
      setCustomTopic(preferredTopic);
      setIsCustomTopicMode(true);
    } else {
      setSelectedTopic(pickerConfig.chips[0] || '');
      setCustomTopic('');
      setIsCustomTopicMode(false);
    }
    setStep(2);
  };

  const handleRequestMic = async () => {
    setPermissionError('');
    if (Platform.OS === 'web') {
      setMicReady(true);
      return;
    }
    try {
      const res = await requestRecordingPermissionsAsync();
      const granted = Boolean(res?.granted);
      setMicReady(granted);
      if (!granted) {
        setPermissionError(
          'Izin mikrofon ditolak. Buka Pengaturan perangkat > Aplikasi > VOIC lalu aktifkan izin Mikrofon.'
        );
      }
    } catch (e) {
      setPermissionError('Gagal memeriksa izin mikrofon. Coba aktifkan melalui Pengaturan perangkat.');
    }
  };

  const handleRequestCamera = async () => {
    setPermissionError('');
    if (Platform.OS === 'web') {
      return;
    }
    try {
      const res = await requestCameraPermission();
      if (!res?.granted) {
        setPermissionError(
          'Izin kamera ditolak. Buka Pengaturan perangkat > Aplikasi > VOIC lalu aktifkan izin Kamera.'
        );
      }
    } catch (e) {
      setPermissionError('Gagal memeriksa izin kamera. Coba aktifkan melalui Pengaturan perangkat.');
    }
  };

  const handlePreviewVoice = async (scenario) => {
    if (playingVoiceKey === scenario.key) {
      stopVoicePreview();
      setPlayingVoiceKey(null);
      return;
    }

    stopVoicePreview();
    setPlayingVoiceKey(scenario.key);

    if (scenario.voiceSampleAudio) {
      try {
        if (Platform.OS === 'web' && typeof window !== 'undefined' && window.Audio) {
          const asset =
            typeof scenario.voiceSampleAudio === 'number'
              ? Asset.fromModule(scenario.voiceSampleAudio)
              : null;
          const audioUri =
            asset?.uri ||
            (typeof scenario.voiceSampleAudio === 'string'
              ? scenario.voiceSampleAudio
              : scenario.voiceSampleAudio?.uri);

          if (audioUri) {
            const audio = new window.Audio(audioUri);
            previewPlayerRef.current = audio;
            audio.onended = () => {
              setPlayingVoiceKey((prev) => (prev === scenario.key ? null : prev));
            };
            audio.onerror = () => {
              setPlayingVoiceKey((prev) => (prev === scenario.key ? null : prev));
            };
            await audio.play();
            return;
          }
        }

        if (Platform.OS !== 'web') {
          await setAudioModeAsync({
            allowsRecording: false,
            playsInSilentMode: true,
          });
        }
        const player = createAudioPlayer(scenario.voiceSampleAudio);
        previewPlayerRef.current = player;
        player.addListener?.('playbackStatusUpdate', (status) => {
          if (status?.didJustFinish) {
            setPlayingVoiceKey((prev) => (prev === scenario.key ? null : prev));
          }
        });
        player.play();
        return;
      } catch (e) {
        setPlayingVoiceKey(null);
        return;
      }
    }

    const speakOpts = await getPersonaSpeechOptions(scenario.key, language);
    Speech.speak(speechText(scenario.voiceSample, language), {
      ...speakOpts,
      onDone: () => setPlayingVoiceKey(null),
      onStopped: () => setPlayingVoiceKey(null),
      onError: () => setPlayingVoiceKey(null),
    });
  };

  const handleChangeLanguage = (nextLang) => {
    setLanguage(nextLang);
    if (selectedMode && !isCustomTopicMode) {
      const currentConfig = getScenarioStepTwoConfig(selectedMode, language).positionPicker;
      const nextConfig = getScenarioStepTwoConfig(selectedMode, nextLang).positionPicker;
      const currentIdx = currentConfig.chips.indexOf(selectedTopic);
      if (currentIdx >= 0 && nextConfig.chips[currentIdx]) {
        setSelectedTopic(nextConfig.chips[currentIdx]);
      } else if (nextConfig.chips.length > 0 && selectedTopic !== '') {
        setSelectedTopic(nextConfig.chips[0]);
      }
    }
  };

  const resolvedTopic = isCustomTopicMode ? customTopic.trim() : selectedTopic.trim();

  const missingRequiredField = useMemo(() => {
    for (const field of stepTwoConfig.contextFields) {
      if (field.required && !String(contextValues[field.id] || '').trim()) {
        return field;
      }
    }
    return null;
  }, [stepTwoConfig.contextFields, contextValues]);

  const disabledReason = !resolvedTopic
    ? (isEn ? 'Choose or enter a topic first' : 'Pilih atau tulis pilihanmu dulu')
    : missingRequiredField
      ? (missingRequiredField.requiredMessage || `Isi ${missingRequiredField.label.toLowerCase()} dulu`)
      : '';

  const handleStart = async () => {
    if (!selectedMode) return;
    if (!resolvedTopic) {
      setTopicValidationError(isEn ? 'Choose or enter a topic first.' : 'Pilih salah satu opsi atau tulis pilihanmu dulu.');
      return;
    }

    if (missingRequiredField) {
      setContextErrors((prev) => ({
        ...prev,
        [missingRequiredField.id]: missingRequiredField.requiredMessage || 'Wajib diisi',
      }));
      return;
    }

    setTopicValidationError('');
    setContextErrors({});
    setStartError('');
    setIsStarting(true);

    const combinedContext = formatContextMaterial(
      stepTwoConfig.contextFields,
      contextValues,
      attachedFile
    );

    try {
      const res = await apiService.startExam(selectedMode.key, {
        topic: resolvedTopic,
        language,
        contextMaterial: combinedContext || null,
        sessionType,
      });

      if (res.success) {
        onStartPractice({
          sessionId: res.session_id,
          modeKey: selectedMode.key,
          role: {
            name: selectedMode.examiner?.name || 'VOIC AI',
            title: selectedMode.examiner?.title_i18n?.[language] || selectedMode.examiner?.title || '',
            role_type: selectedMode.role_type,
          },
          scenario: {
            name: resolvedTopic || (selectedMode.title_i18n?.[language] || selectedMode.title),
          },
          language,
          sessionType,
          initialGreeting: res.examiner_message?.text || '',
          initialAudioUrl: res.examiner_message?.audio_url,
          partTitle: res.part_title,
          initialPayload: res,
        });
      } else if (res.message && !String(res.message).toLowerCase().includes('unauthenticated')) {
        setStartError(res.message || 'Telepon belum tersambung. Periksa lagi pilihanmu.');
      }
    } catch (err) {
      setStartError('Gagal menghubungkan. Pastikan server aktif dan Wi-Fi stabil.');
    } finally {
      setIsStarting(false);
    }
  };

  const renderTopBar = () => (
    <View style={[styles.topBar, { paddingTop: Math.max(insets.top + 8, 16) }]}>
      <View style={styles.brandRow}>
        <View style={styles.logoWrap}>
          <VoicLogo width={88} height={25} wordmarkColor={colors.textStrong} />
        </View>
        <View style={[styles.micStatusChip, !micReady && styles.micStatusChipWarn]}>
          <Feather
            name={micReady ? 'mic' : 'mic-off'}
            size={12}
            color={micReady ? colors.successText : colors.warningText}
          />
          <Text style={[styles.micStatusText, !micReady && styles.micStatusTextWarn]}>
            {micReady ? 'Mikrofon Siap' : 'Perlu Izin'}
          </Text>
        </View>
      </View>

      <View
        style={styles.userAvatarCircle}
        accessible
        accessibilityLabel={`Profil ${user?.name || 'Peserta'}`}
      >
        <Text style={styles.userAvatarInitials}>{getUserInitials(user?.name)}</Text>
      </View>
    </View>
  );

  if (isLoading) {
    return (
      <View style={styles.container}>
        {renderTopBar()}
        <ScrollView
          style={styles.scrollView}
          contentContainerStyle={[
            styles.scrollContent,
            { paddingBottom: Math.max(insets.bottom, 16) + 84 },
          ]}
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.stepOneWrap}>
            <HeroCard />
            <StepIndicator currentStep={1} totalSteps={2} />
            <View style={styles.skeletonList}>
              <ScenarioCardSkeleton />
              <ScenarioCardSkeleton />
              <ScenarioCardSkeleton />
            </View>
          </View>
        </ScrollView>
      </View>
    );
  }

  if (loadError || modes.length === 0) {
    return (
      <View style={styles.container}>
        {renderTopBar()}
        <View style={styles.errorState}>
          <View style={styles.errorIcon}>
            <Feather name="wifi-off" size={26} color={colors.warning} />
          </View>
          <Text style={styles.errorTitle}>Daftar teman ngobrol belum bisa dimuat</Text>
          <Text style={styles.errorCopy}>
            Pastikan server Laravel aktif dan HP berada di Wi-Fi yang sama dengan laptop, lalu coba lagi.
          </Text>
          <TouchableOpacity style={styles.retryButton} onPress={loadModes} activeOpacity={0.85}>
            <Feather name="refresh-cw" size={15} color={colors.onPrimary} />
            <Text style={styles.retryText}>Coba Lagi</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  const visual = SCENARIO_METADATA[selectedMode?.key] || SCENARIO_METADATA.sidang;
  const cameraGranted = Platform.OS === 'web' ? true : Boolean(cameraPermission?.granted);

  const modeTitle = selectedMode?.title_i18n?.[language] || selectedMode?.title || 'Telepon';
  const examinerTitle = selectedMode?.examiner?.title_i18n?.[language] || selectedMode?.examiner?.title || '';

  const renderStepOne = () => (
    <View style={styles.stepOneWrap}>
      <HeroCard
        title={isEn ? 'Who do you want to call first?' : 'Mau nelpon siapa duluan?'}
        subtitle={isEn ? '10 min · Voice & camera · With notes' : '10 menit · Suara & kamera · Ada catatan'}
      />

      <StepIndicator currentStep={1} totalSteps={2} />

      <View style={styles.sectionHeaderRow}>
        <Text style={styles.sectionTitle}>
          {isEn ? 'Choose a scenario' : 'Pilih skenario'}
        </Text>
        <View style={styles.sectionCountPill}>
          <Text style={styles.sectionCountText}>
            {enrichedScenarios.length} {isEn ? 'scenarios' : 'skenario'}
          </Text>
        </View>
      </View>

      {enrichedScenarios.length === 0 ? (
        <View style={styles.emptyState}>
          <View style={styles.emptyIconBox}>
            <Feather name="inbox" size={22} color={colors.textSecondary} />
          </View>
          <Text style={styles.emptyTitle}>Belum ada skenario</Text>
          <Text style={styles.emptySubtitle}>
            Skenario latihan akan muncul di sini setelah dimuat dari server.
          </Text>
        </View>
      ) : (
        <View style={styles.scenarioList}>
          {enrichedScenarios.map((scenario) => (
            <ScenarioCard
              key={scenario.key}
              scenario={scenario}
              onPress={(item) => handleSelectMode(item.rawMode)}
              onPreviewVoice={handlePreviewVoice}
              isPlayingVoice={playingVoiceKey === scenario.key}
            />
          ))}
        </View>
      )}
    </View>
  );

  const renderStepTwo = () => (
    <View style={styles.stepTwoWrap}>
      <StepIndicator currentStep={2} />

      <PersonaSummaryBar
        avatar={visual.avatar}
        roleName={examinerTitle || selectedMode?.examiner?.name || 'VOIC AI'}
        scenarioTitle={modeTitle}
        onChangePersona={() => setStep(1)}
      />

      <LanguageSwitcher value={language} onChange={handleChangeLanguage} />

      <PositionPicker
        label={topicConfig.title}
        subtitle={topicConfig.subtitle}
        placeholder={topicConfig.placeholder}
        chips={topicConfig.chips}
        selectedTopic={selectedTopic}
        customTopic={customTopic}
        isCustomMode={isCustomTopicMode}
        validationError={topicValidationError}
        onSelectChip={(chip) => {
          setIsCustomTopicMode(false);
          setSelectedTopic(chip);
          setTopicValidationError('');
        }}
        onSelectCustom={() => {
          setIsCustomTopicMode(true);
          setTopicValidationError('');
        }}
        onChangeCustomTopic={(text) => {
          setCustomTopic(text);
          if (text.trim()) {
            setTopicValidationError('');
          }
        }}
      />

      <ContextForm
        fields={stepTwoConfig.contextFields}
        values={contextValues}
        uploadOption={stepTwoConfig.uploadOption}
        attachedFile={attachedFile}
        errors={contextErrors}
        onChangeValue={(fieldId, text) => {
          setContextValues((prev) => ({ ...prev, [fieldId]: text }));
          if (text.trim()) {
            setContextErrors((prev) => ({ ...prev, [fieldId]: '' }));
          }
        }}
        onAttachFile={setAttachedFile}
        onRemoveFile={() => setAttachedFile(null)}
      />

      <DeviceReadinessCheck
        micGranted={micReady}
        cameraGranted={cameraGranted}
        permissionError={permissionError}
        onRequestMic={handleRequestMic}
        onRequestCamera={handleRequestCamera}
      />
    </View>
  );

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      {renderTopBar()}

      <ScrollView
        ref={scrollRef}
        style={styles.scrollView}
        contentContainerStyle={[
          styles.scrollContent,
          {
            paddingBottom:
              step === 1
                ? Math.max(insets.bottom, 16) + 84
                : Math.max(insets.bottom, 12) + 128,
          },
        ]}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        <Animated.View style={{ opacity: stepAnim }}>
          {step === 1 ? renderStepOne() : renderStepTwo()}
        </Animated.View>
      </ScrollView>

      {step === 2 && (
        <StickyActionBar
          summaryTopic={resolvedTopic}
          durationText="Maks 10 menit"
          disabled={!resolvedTopic || !selectedMode || Boolean(missingRequiredField)}
          disabledReason={disabledReason}
          isLoading={isStarting}
          errorMessage={startError}
          onStart={handleStart}
          onRetry={handleStart}
        />
      )}
    </KeyboardAvoidingView>
  );
}

const createStyles = (colors) => {
  const isLight = colors.mode === 'light';
  const cardShadow = isLight
    ? {
        shadowColor: colors.shadowColor,
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.06,
        shadowRadius: 12,
        elevation: 1,
      }
    : {};

  return StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: colors.background,
    },
    centerContainer: {
      flex: 1,
      backgroundColor: colors.background,
      justifyContent: 'center',
      alignItems: 'center',
    },
    loadingText: {
      color: colors.textSecondary,
      fontSize: 13,
      marginTop: 12,
      fontWeight: '500',
    },

    errorState: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
      paddingHorizontal: 32,
    },
    errorIcon: {
      width: 60,
      height: 60,
      borderRadius: 30,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: colors.warningSoft,
      borderWidth: 1,
      borderColor: colors.warningBorder,
      marginBottom: 16,
    },
    errorTitle: {
      fontSize: 17,
      fontWeight: '800',
      color: colors.textStrong,
      textAlign: 'center',
    },
    errorCopy: {
      fontSize: 13,
      color: colors.textSecondary,
      textAlign: 'center',
      lineHeight: 19,
      marginTop: 8,
    },
    retryButton: {
      minHeight: 48,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      marginTop: 20,
      paddingHorizontal: 22,
      borderRadius: 14,
      backgroundColor: colors.primary,
    },
    retryText: {
      color: colors.onPrimary,
      fontSize: 14,
      fontWeight: '800',
    },

    topBar: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      paddingHorizontal: 20,
      paddingBottom: 12,
      backgroundColor: colors.surface,
      borderBottomWidth: 1,
      borderBottomColor: colors.border,
      zIndex: 10,
    },
    brandRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
      flex: 1,
      minWidth: 0,
    },
    logoWrap: {
      flexShrink: 0,
      justifyContent: 'center',
    },
    micStatusChip: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 5,
      backgroundColor: colors.successSoft,
      borderWidth: 1,
      borderColor: colors.successBorder,
      paddingHorizontal: 8,
      paddingVertical: 4,
      borderRadius: 999,
      flexShrink: 0,
    },
    micStatusChipWarn: {
      backgroundColor: colors.warningSoft,
      borderColor: colors.warningBorder,
    },
    micStatusText: {
      fontSize: 11,
      fontWeight: '700',
      color: colors.successText,
    },
    micStatusTextWarn: {
      color: colors.warningText,
    },
    userAvatarCircle: {
      width: 34,
      height: 34,
      borderRadius: 12,
      backgroundColor: colors.primary,
      borderWidth: 1,
      borderColor: colors.tintBorder,
      justifyContent: 'center',
      alignItems: 'center',
      flexShrink: 0,
    },
    userAvatarInitials: {
      fontSize: 12,
      fontWeight: '800',
      color: colors.onPrimary,
    },

    scrollView: {
      flex: 1,
      overflow: 'hidden',
    },
    scrollContent: {
      paddingHorizontal: 16,
      paddingTop: 16,
    },
    stepOneWrap: {
      width: '100%',
      maxWidth: 480,
      alignSelf: 'center',
      gap: 12,
    },
    stepTwoWrap: {
      width: '100%',
      maxWidth: 480,
      alignSelf: 'center',
      gap: 12,
    },
    skeletonList: {
      gap: 12,
    },

    resumeCard: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
      padding: 12,
      borderRadius: 16,
      backgroundColor: colors.card,
      borderWidth: 1,
      borderColor: colors.tintBorder,
    },
    resumeCardHovered: {
      backgroundColor: colors.surfaceElevated,
      borderColor: colors.primaryLight,
    },
    resumeCardPressed: {
      transform: [{ scale: 0.98 }],
    },
    resumeCardFocused: {
      borderColor: colors.accentCyan,
    },
    resumeAvatar: {
      width: 40,
      height: 40,
      borderRadius: 12,
      backgroundColor: colors.inset,
      flexShrink: 0,
    },
    resumeBody: {
      flex: 1,
      minWidth: 0,
    },
    resumeEyebrow: {
      fontSize: 11,
      fontWeight: '600',
      color: colors.accentCyan,
    },
    resumeTitle: {
      fontSize: 14,
      fontWeight: '700',
      color: colors.textStrong,
      marginTop: 2,
    },
    resumeAction: {
      width: 32,
      height: 32,
      borderRadius: 16,
      backgroundColor: colors.tint,
      alignItems: 'center',
      justifyContent: 'center',
      flexShrink: 0,
    },

    sectionHeaderRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginTop: 4,
      gap: 8,
    },
    sectionTitle: {
      flex: 1,
      fontSize: 17,
      fontWeight: '800',
      color: colors.textStrong,
      letterSpacing: -0.2,
    },
    sectionCountPill: {
      backgroundColor: colors.tint,
      borderWidth: 1,
      borderColor: colors.tintBorder,
      paddingHorizontal: 10,
      paddingVertical: 4,
      borderRadius: 999,
    },
    sectionCountText: {
      fontSize: 12,
      fontWeight: '700',
      color: colors.accentCyan,
    },

    scenarioList: {
      gap: 12,
    },
    emptyState: {
      alignItems: 'center',
      justifyContent: 'center',
      paddingVertical: 32,
      paddingHorizontal: 20,
      borderRadius: 20,
      backgroundColor: colors.card,
      borderWidth: 1,
      borderColor: colors.border,
      gap: 8,
    },
    emptyIconBox: {
      width: 48,
      height: 48,
      borderRadius: 16,
      backgroundColor: colors.tint,
      alignItems: 'center',
      justifyContent: 'center',
      marginBottom: 4,
    },
    emptyTitle: {
      fontSize: 15,
      fontWeight: '700',
      color: colors.textStrong,
    },
    emptySubtitle: {
      fontSize: 13,
      color: colors.textSecondary,
      textAlign: 'center',
      lineHeight: 18,
    },

    backRow: {
      flexDirection: 'row',
      alignItems: 'center',
      alignSelf: 'flex-start',
      minHeight: 40,
      marginLeft: -6,
      paddingRight: 12,
      marginBottom: 6,
    },
    backText: {
      fontSize: 13,
      fontWeight: '700',
      color: colors.textSecondary,
    },
    examinerCard: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
      padding: 14,
      borderRadius: 20,
      borderWidth: 1,
      backgroundColor: colors.card,
      overflow: 'hidden',
      marginBottom: 16,
      ...cardShadow,
    },
    examinerGlow: {
      position: 'absolute',
      top: -40,
      right: -30,
      width: 130,
      height: 130,
      borderRadius: 65,
    },
    examinerAvatar: {
      width: 52,
      height: 52,
      borderRadius: 16,
      borderWidth: 2,
      backgroundColor: colors.inset,
    },
    examinerEyebrow: {
      fontSize: 9.5,
      fontWeight: '800',
      letterSpacing: 0.6,
    },
    examinerName: {
      fontSize: 16,
      fontWeight: '800',
      color: colors.textStrong,
      marginTop: 2,
    },
    examinerRole: {
      fontSize: 11.5,
      fontWeight: '600',
      color: colors.textSecondary,
      marginTop: 1,
    },
    examinerOnline: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 5,
      paddingHorizontal: 8,
      paddingVertical: 3,
      borderRadius: 999,
      backgroundColor: colors.successSoft,
      borderWidth: 1,
      borderColor: colors.successBorder,
    },
    examinerOnlineDot: {
      width: 6,
      height: 6,
      borderRadius: 3,
      backgroundColor: colors.success,
    },
    examinerOnlineText: {
      fontSize: 10,
      fontWeight: '800',
      color: colors.successText,
    },

    sectionCard: {
      backgroundColor: colors.card,
      borderRadius: 20,
      borderWidth: 1,
      borderColor: colors.border,
      padding: 16,
      marginBottom: 14,
      ...cardShadow,
    },
    cardTitle: {
      fontSize: 15.5,
      fontWeight: '800',
      color: colors.textStrong,
    },
    cardSub: {
      fontSize: 12,
      color: colors.textSecondary,
      marginTop: 3,
      lineHeight: 17,
    },

    sessionTypeGrid: {
      flexDirection: 'row',
      gap: 10,
      marginTop: 12,
    },
    typeCard: {
      flex: 1,
      backgroundColor: colors.inset,
      borderRadius: 14,
      borderWidth: 1.5,
      borderColor: colors.border,
      padding: 12,
    },
    typeCardTop: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginBottom: 8,
    },
    typeCardTitle: {
      fontSize: 13.5,
      fontWeight: '800',
      color: colors.textSecondary,
    },
    typeCardDesc: {
      fontSize: 11,
      color: colors.textMuted,
      marginTop: 3,
      lineHeight: 15,
    },

    segmentedRow: {
      flexDirection: 'row',
      backgroundColor: colors.inset,
      borderRadius: 14,
      padding: 4,
      gap: 6,
      borderWidth: 1,
      borderColor: colors.hairline,
    },
    segmentBtn: {
      flex: 1,
      minHeight: 40,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      paddingVertical: 8,
      borderRadius: 10,
      gap: 7,
      borderWidth: 1,
      borderColor: 'transparent',
    },
    segmentBtnActive: {
      backgroundColor: colors.card,
      borderColor: colors.border,
    },
    segmentCode: {
      fontSize: 10,
      fontWeight: '800',
      color: colors.textMuted,
      backgroundColor: colors.hairline,
      paddingHorizontal: 6,
      paddingVertical: 2,
      borderRadius: 5,
      overflow: 'hidden',
    },
    segmentText: {
      fontSize: 12.5,
      fontWeight: '600',
      color: colors.textSecondary,
    },
    segmentTextActive: {
      color: colors.textStrong,
      fontWeight: '700',
    },

    topicChipWrap: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 8,
    },
    topicChip: {
      minHeight: 36,
      justifyContent: 'center',
      backgroundColor: colors.inset,
      borderRadius: 999,
      borderWidth: 1,
      borderColor: colors.border,
      paddingHorizontal: 13,
      paddingVertical: 7,
    },
    topicChipText: {
      fontSize: 12,
      fontWeight: '600',
      color: colors.textSecondary,
    },
    topicChipTextActive: {
      color: colors.textStrong,
      fontWeight: '700',
    },

    inputLabel: {
      fontSize: 10.5,
      fontWeight: '800',
      color: colors.textSecondary,
      letterSpacing: 0.7,
      marginBottom: 6,
    },
    inputLabelFlat: {
      flex: 1,
      fontSize: 10.5,
      fontWeight: '800',
      color: colors.textSecondary,
      letterSpacing: 0.7,
      marginRight: 8,
    },
    contextLabelRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginTop: 16,
      marginBottom: 6,
    },
    charCounter: {
      fontSize: 10.5,
      color: colors.textMuted,
      fontWeight: '600',
    },
    textInput: {
      height: 48,
      borderRadius: 12,
      backgroundColor: colors.inset,
      borderWidth: 1,
      borderColor: colors.border,
      paddingHorizontal: 13,
      color: colors.textStrong,
      fontSize: 13.5,
    },
    textArea: {
      height: 80,
      paddingTop: 12,
      textAlignVertical: 'top',
    },

    footer: {
      paddingHorizontal: 18,
      paddingTop: 12,
      paddingBottom: 12,
      backgroundColor: colors.surface,
      borderTopWidth: 1,
      borderTopColor: colors.border,
    },
    summaryEyebrow: {
      fontSize: 10,
      fontWeight: '800',
      color: colors.accentCyan,
      letterSpacing: 0.8,
      marginBottom: 2,
    },
    summaryStrip: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginBottom: 10,
      gap: 10,
    },
    summaryStripText: {
      fontSize: 12.5,
      fontWeight: '700',
      color: colors.textPrimary,
    },
    summaryStripBadge: {
      fontSize: 10,
      fontWeight: '800',
      paddingHorizontal: 8,
      paddingVertical: 3,
      borderRadius: 6,
      overflow: 'hidden',
    },
    startButton: {
      borderRadius: 16,
      overflow: 'hidden',
      shadowOffset: { width: 0, height: 6 },
      shadowOpacity: 0.35,
      shadowRadius: 14,
      elevation: 6,
    },
    buttonGradient: {
      height: 52,
      justifyContent: 'center',
      alignItems: 'center',
    },
    ctaContent: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
    },
    startButtonText: {
      color: colors.onPrimary,
      fontSize: 15,
      fontWeight: '800',
      letterSpacing: 0.2,
    },
  });
};
