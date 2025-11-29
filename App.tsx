import 'react-native-get-random-values';
import React, { useState, useEffect } from 'react';
import { Platform, StyleSheet,PermissionsAndroid, Text, View, TouchableOpacity, ScrollView, StatusBar, useColorScheme } from 'react-native';
import {
  SafeAreaView,
  SafeAreaProvider,
} from 'react-native-safe-area-context';
import { v4 as uuidv4 } from 'uuid';
import RNCallKeep from 'react-native-callkeep';
// @ts-ignore
import BackgroundTimer from 'react-native-background-timer';
import DeviceInfo from 'react-native-device-info';

// Type declarations
type CallsMap = Record<string, string>;
type HeldCallsMap = Record<string, boolean>;
type MutedCallsMap = Record<string, boolean>;

BackgroundTimer.start();

const hitSlop = { top: 10, left: 10, right: 10, bottom: 10};

const options = {
  ios: {
    appName: 'My app name',
  },
  android: {
    alertTitle: 'Permissions required',
    alertDescription: 'This application needs to access your phone accounts',
    cancelButton: 'Cancel',
    okButton: 'ok',
    imageName: 'phone_account_icon',
    additionalPermissions: [PermissionsAndroid.PERMISSIONS.RECORD_AUDIO],
    foregroundService: {
      channelId: 'com.company.my',
      channelName: 'Foreground service for my app',
      notificationTitle: 'My app is running on background',
      notificationIcon: 'Path to the resource icon of the notification',
    }, 
  }
};

RNCallKeep.setup(options).then(accepted => {});

const getNewUuid = () => uuidv4().toLowerCase();

const format = (uuid: string) => uuid.split('-')[0];

const getRandomNumber = () => String(Math.floor(Math.random() * 100000));

const isIOS = Platform.OS === 'ios';

function App() {
  const isDarkMode = useColorScheme() === 'dark';
  const [logText, setLog] = useState('');
  const [heldCalls, setHeldCalls] = useState<HeldCallsMap>({}); // callKeep uuid: held
  const [mutedCalls, setMutedCalls] = useState<MutedCallsMap>({}); // callKeep uuid: muted
  const [calls, setCalls] = useState<CallsMap>({}); // callKeep uuid: number
  const [isEmulator, setIsEmulator] = useState(false);

  const log = (text: string) => {
    console.info(text);
    setLog(logText + "\n" + text);
  };

  const addCall = (callUUID: string, number: string) => {
    setHeldCalls({ ...heldCalls, [callUUID]: false });
    setCalls({ ...calls, [callUUID]: number });
  };

  const removeCall = (callUUID: string) => {
    const { [callUUID]: _, ...updated } = calls;
    const { [callUUID]: __, ...updatedHeldCalls } = heldCalls;

    setCalls(updated);
    setHeldCalls(updatedHeldCalls);
  };

  const setCallHeld = (callUUID: string, held: boolean) => {
    setHeldCalls({ ...heldCalls, [callUUID]: held });
  };

  const setCallMuted = (callUUID: string, muted: boolean) => {
    setMutedCalls({ ...mutedCalls, [callUUID]: muted });
  };

  const displayIncomingCall = (number: string) => {
    const callUUID = getNewUuid();
    addCall(callUUID, number);

    log(`[displayIncomingCall] ${format(callUUID)}, number: ${number}`);

    RNCallKeep.displayIncomingCall(callUUID, number, number, 'number', false);
  };

  const displayIncomingCallNow = () => {
    displayIncomingCall(getRandomNumber());
  };

  const displayIncomingCallDelayed = () => {
    BackgroundTimer.setTimeout(() => {
      displayIncomingCall(getRandomNumber());
    }, 3000);
  };

  const answerCall = ({ callUUID }: { callUUID: string }) => {
    const number = calls[callUUID];
    log(`[answerCall] ${format(callUUID)}, number: ${number}`);

    RNCallKeep.startCall(callUUID, number, number);

    BackgroundTimer.setTimeout(() => {
      log(`[setCurrentCallActive] ${format(callUUID)}, number: ${number}`);
      RNCallKeep.setCurrentCallActive(callUUID);
    }, 1000);
  };

  const didPerformDTMFAction = ({ callUUID, digits }: { callUUID: string; digits: string }) => {
    const number = calls[callUUID];
    log(`[didPerformDTMFAction] ${format(callUUID)}, number: ${number} (${digits})`);
  };

  const didReceiveStartCallAction = ({ handle }: { handle: string }) => {
    if (!handle) {
      // @TODO: sometime we receive `didReceiveStartCallAction` with handle` undefined`
      return;
    }
    const callUUID = getNewUuid();
    addCall(callUUID, handle);

    log(`[didReceiveStartCallAction] ${callUUID}, number: ${handle}`);

    RNCallKeep.startCall(callUUID, handle, handle);

    BackgroundTimer.setTimeout(() => {
      log(`[setCurrentCallActive] ${format(callUUID)}, number: ${handle}`);
      RNCallKeep.setCurrentCallActive(callUUID);
    }, 1000);
  };

  const didPerformSetMutedCallAction = ({ muted, callUUID }: { muted: boolean; callUUID: string }) => {
    const number = calls[callUUID];
    log(`[didPerformSetMutedCallAction] ${format(callUUID)}, number: ${number} (${muted})`);

    setCallMuted(callUUID, muted);
  };

  const didToggleHoldCallAction = ({ hold, callUUID }: { hold: boolean; callUUID: string }) => {
    const number = calls[callUUID];
    log(`[didToggleHoldCallAction] ${format(callUUID)}, number: ${number} (${hold})`);

    setCallHeld(callUUID, hold);
  };

  const endCall = ({ callUUID }: { callUUID: string }) => {
    const handle = calls[callUUID];
    log(`[endCall] ${format(callUUID)}, number: ${handle}`);

    removeCall(callUUID);
  };

  const hangup = (callUUID: string) => {
    RNCallKeep.endCall(callUUID);
    removeCall(callUUID);
  };

  const setOnHold = (callUUID: string, held: boolean) => {
    const handle = calls[callUUID];
    RNCallKeep.setOnHold(callUUID, held);
    log(`[setOnHold: ${held}] ${format(callUUID)}, number: ${handle}`);

    setCallHeld(callUUID, held);
  };

  const setOnMute = (callUUID: string, muted: boolean) => {
    const handle = calls[callUUID];
    RNCallKeep.setMutedCall(callUUID, muted);
    log(`[setMutedCall: ${muted}] ${format(callUUID)}, number: ${handle}`);

    setCallMuted(callUUID, muted);
  };

  const updateDisplay = (callUUID: string) => {
    const number = calls[callUUID];
    // Workaround because Android doesn't display well displayName, se we have to switch ...
    if (isIOS) {
      RNCallKeep.updateDisplay(callUUID, 'New Name', number);
    } else {
      RNCallKeep.updateDisplay(callUUID, number, 'New Name');
    }

    log(`[updateDisplay: ${number}] ${format(callUUID)}`);
  };

  useEffect(() => {
    RNCallKeep.addEventListener('answerCall', answerCall);
    RNCallKeep.addEventListener('didPerformDTMFAction', didPerformDTMFAction);
    RNCallKeep.addEventListener('didReceiveStartCallAction', didReceiveStartCallAction);
    RNCallKeep.addEventListener('didPerformSetMutedCallAction', didPerformSetMutedCallAction);
    RNCallKeep.addEventListener('didToggleHoldCallAction', didToggleHoldCallAction);
    RNCallKeep.addEventListener('endCall', endCall);

    return () => {
      RNCallKeep.removeEventListener('answerCall');
      RNCallKeep.removeEventListener('didPerformDTMFAction');
      RNCallKeep.removeEventListener('didReceiveStartCallAction');
      RNCallKeep.removeEventListener('didPerformSetMutedCallAction');
      RNCallKeep.removeEventListener('didToggleHoldCallAction');
      RNCallKeep.removeEventListener('endCall');
    }
  }, []);

  useEffect(() => {
    if (isIOS) {
      DeviceInfo.isEmulator().then(setIsEmulator);
    }
  }, []);

  if (isIOS && isEmulator) {
    return <Text style={styles.container}>CallKeep doesn't work on iOS emulator</Text>;
  }


  return (
    <SafeAreaProvider>
      <StatusBar barStyle={isDarkMode ? 'light-content' : 'dark-content'} />
      <SafeAreaView style={{flex: 1}} edges={['top', 'bottom', 'left', 'right']}>
        <View style={styles.container}>
            <TouchableOpacity onPress={displayIncomingCallNow} style={styles.button} hitSlop={hitSlop}>
              <Text>Display incoming call now</Text>
            </TouchableOpacity>

            <TouchableOpacity onPress={displayIncomingCallDelayed} style={styles.button} hitSlop={hitSlop}>
              <Text>Display incoming call now in 3s</Text>
            </TouchableOpacity>

            {Object.keys(calls).map(callUUID => (
              <View key={callUUID} style={styles.callButtons}>
                <TouchableOpacity
                  onPress={() => setOnHold(callUUID, !heldCalls[callUUID])}
                  style={heldCalls[callUUID] ? styles.unholdButton : styles.holdButton}
                  hitSlop={hitSlop}
                >
                  <Text style={styles.buttonText}>{heldCalls[callUUID] ? 'Unhold' : 'Hold'} {calls[callUUID]}</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  onPress={() => updateDisplay(callUUID)}
                  style={styles.updateDisplayButton}
                  hitSlop={hitSlop}
                >
                  <Text style={styles.buttonText}>Update display</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  onPress={() => setOnMute(callUUID, !mutedCalls[callUUID])}
                  style={mutedCalls[callUUID] ? styles.unmuteButton : styles.muteButton}
                  hitSlop={hitSlop}
                >
                  <Text style={styles.buttonText}>{mutedCalls[callUUID] ? 'Unmute' : 'Mute'} {calls[callUUID]}</Text>
                </TouchableOpacity>

                <TouchableOpacity onPress={() => hangup(callUUID)} style={styles.hangupButton} hitSlop={hitSlop}>
                  <Text style={styles.buttonText}>Hangup {calls[callUUID]}</Text>
                </TouchableOpacity>
              </View>
            ))}

            <ScrollView style={styles.logContainer}>
              <Text style={styles.log}>
                {logText}
              </Text>
            </ScrollView>
        </View>
      </SafeAreaView>
    </SafeAreaProvider>
  );
}


const styles = StyleSheet.create({
  container: {
    flex: 1,
    padding: 20,
    backgroundColor: '#fff',
    alignItems: 'center',
    justifyContent: 'center',
  },
  button: {
    marginHorizontal: 10,
    marginVertical: 10,
    padding: 10,
    borderRadius: 5,
    backgroundColor: '#b8c5ddff',
  },
  holdButton: {
    marginRight: 10,
    marginVertical: 10,
    padding: 10,
    borderRadius: 5,
    backgroundColor: '#FFA500', // Orange for Hold
  },
  unholdButton: {
    marginRight: 10,
    marginVertical: 10,
    padding: 10,
    borderRadius: 5,
    backgroundColor: '#4CAF50', // Green for Unhold
  },
  updateDisplayButton: {
    marginRight: 10,
    marginVertical: 10,
    padding: 10,
    borderRadius: 5,
    backgroundColor: '#2196F3', // Blue for Update display
  },
  muteButton: {
    marginRight: 10,
    marginVertical: 10,
    padding: 10,
    borderRadius: 5,
    backgroundColor: '#9C27B0', // Purple for Mute
  },
  unmuteButton: {
    marginRight: 10,
    marginVertical: 10,
    padding: 10,
    borderRadius: 5,
    backgroundColor: '#00BCD4', // Cyan for Unmute
  },
  hangupButton: {
    marginRight: 10,
    marginVertical: 10,
    padding: 10,
    borderRadius: 5,
    backgroundColor: '#F44336', // Red for Hangup
  },
  buttonText: {
    color: '#fff',
    fontWeight: '600',
  },
  callButtons: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    paddingHorizontal: 30,
    width: '100%',
  },
  logContainer: {
    flex: 3,
    width: '100%',
    backgroundColor: '#D9D9D9',
  },
  log: {
    fontSize: 10,
  }

});

export default App;
