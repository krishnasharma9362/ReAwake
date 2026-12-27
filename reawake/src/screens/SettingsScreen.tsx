import { useEffect, useState } from "react";
import {
  AppState,
  Image,
  Pressable,
  ScrollView,
  Switch,
  Text,
  TextInput,
  View,
} from "react-native";
import { Button, Card, Divider, FadeIn, Label, ScreenHeader } from "../components/ui";
import { AboutScreen } from "./AboutScreen";
import { SupportScreen } from "./SupportScreen";
import { HelpScreen } from "./HelpScreen";
import { SUPPORT_EMAIL } from "../config";
import { SoundPicker } from "./SoundPicker";
import { DiagnosticsPage, ExtremePage, NotificationsPage, PermissionCard, StatusRow } from "./SettingsExtra";
import { TermsScreen } from "./TermsScreen";
import { LegalScreen, type LegalDocId } from "./LegalScreen";
import { ReferralCard } from "../components/ReferralCard";
import { APP_VERSION } from "../lib/version";
import { PRO_THEMES, WAKE_CHECK_FEATURE, isPro, themeLocked } from "../lib/premium";
import { THEMES, useTheme } from "../theme";
import { TIMER_THEMES } from "../lib/timerThemes";
import { MISSIONS, MISSION_CATEGORIES, missionsByCategory } from "../missions/catalog";
import { previewSound, stopSound } from "../lib/sound";
import { type EngineStatus, type SettingsTarget } from "../lib/alarmEngine";
import { alarmTime, pad } from "../lib/time";
import { SOUNDS, soundName } from "../lib/sounds";
import { pickCustomSound } from "../lib/pickSound";
import { confirmAction, note } from "../lib/feedback";
import {
  RELIABILITY_FACTS,
  SAMSUNG_HINT,
  askNotificationPermission,
  checkFromBoolean,
  notificationPermission,
  openAppSettings,
  openBatteryRequest,
  openExactAlarmSettings,
  openFullScreenSettings,
  openNotificationSettings,
  type CheckState,
  type PermissionState,
} from "../lib/reliability";
import type {
  Account,
  CustomSoundEntry,
  MissionId,
  Settings,
  SoundId,
  ThemeId,
} from "../types";
import { requestDeviceAdmin, disableDeviceAdmin } from "../lib/deviceAdmin";
