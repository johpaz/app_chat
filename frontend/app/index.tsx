import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TextInput,
  TouchableOpacity,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
  Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Audio } from 'expo-av';
import AsyncStorage from '@react-native-async-storage/async-storage';
import axios from 'axios';
import { Ionicons } from '@expo/vector-icons';

// Helper function to generate UUID compatible with web and mobile
const generateUUID = () => {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function(c) {
    const r = Math.random() * 16 | 0;
    const v = c === 'x' ? r : (r & 0x3 | 0x8);
    return v.toString(16);
  });
};

// Webhook URL
const WEBHOOK_URL = 'https://n8n.srv991465.hstgr.cloud/webhook/020634b0-50f5-43fe-b52a-9cf6d8edfa81';

// Tipos de mensajes
type MessageStatus = 'sending' | 'sent' | 'error';
type MessageType = 'user' | 'agent';

interface Message {
  id: string;
  text?: string;
  audioUri?: string;
  audioDuration?: number;
  type: MessageType;
  status: MessageStatus;
  timestamp: number;
}

export default function ChatScreen() {
  const [messages, setMessages] = useState<Message[]>([]);
  const [inputText, setInputText] = useState('');
  const [sessionId, setSessionId] = useState<string>('');
  const [isRecording, setIsRecording] = useState(false);
  const [recording, setRecording] = useState<Audio.Recording | null>(null);
  const [recordingDuration, setRecordingDuration] = useState(0);
  const flatListRef = useRef<FlatList>(null);
  const durationIntervalRef = useRef<NodeJS.Timeout | null>(null);

  // Inicializar session ID
  useEffect(() => {
    initializeSession();
    requestAudioPermissions();
  }, []);

  const initializeSession = async () => {
    try {
      let storedSessionId = await AsyncStorage.getItem('sessionId');
      if (!storedSessionId) {
        storedSessionId = generateUUID();
        await AsyncStorage.setItem('sessionId', storedSessionId);
      }
      setSessionId(storedSessionId);
    } catch (error) {
      console.error('Error initializing session:', error);
      setSessionId(generateUUID());
    }
  };

  const requestAudioPermissions = async () => {
    try {
      const { status } = await Audio.requestPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert('Permiso requerido', 'Se necesita permiso para grabar audio');
      }
    } catch (error) {
      console.error('Error requesting audio permissions:', error);
    }
  };

  // Enviar mensaje de texto
  const sendTextMessage = async () => {
    if (!inputText.trim() || !sessionId) return;

    const messageText = inputText.trim();
    setInputText('');

    const newMessage: Message = {
      id: generateUUID(),
      text: messageText,
      type: 'user',
      status: 'sending',
      timestamp: Date.now(),
    };

    setMessages((prev) => [...prev, newMessage]);

    try {
      const response = await axios.post(WEBHOOK_URL, {
        sessionId,
        message: messageText,
        type: 'text',
      });

      // Actualizar estado del mensaje a 'sent'
      setMessages((prev) =>
        prev.map((msg) =>
          msg.id === newMessage.id ? { ...msg, status: 'sent' } : msg
        )
      );

      // Procesar respuesta del webhook
      if (response.data) {
        let agentResponses: Message[] = [];
        
        // Manejar respuesta como array o como objeto único
        if (Array.isArray(response.data)) {
          agentResponses = response.data.map((item: any) => ({
            id: generateUUID(),
            text: item.output || item.message || 'Sin respuesta',
            type: 'agent' as MessageType,
            status: 'sent' as MessageStatus,
            timestamp: Date.now(),
          }));
        } else if (response.data.output || response.data.message) {
          agentResponses = [{
            id: generateUUID(),
            text: response.data.output || response.data.message || 'Sin respuesta',
            type: 'agent' as MessageType,
            status: 'sent' as MessageStatus,
            timestamp: Date.now(),
          }];
        }
        
        if (agentResponses.length > 0) {
          setMessages((prev) => [...prev, ...agentResponses]);
        }
      }
    } catch (error) {
      console.error('Error sending message:', error);
      setMessages((prev) =>
        prev.map((msg) =>
          msg.id === newMessage.id ? { ...msg, status: 'error' } : msg
        )
      );
      Alert.alert('Error', 'No se pudo enviar el mensaje');
    }
  };

  // Iniciar grabación de audio
  const startRecording = async () => {
    try {
      await Audio.setAudioModeAsync({
        allowsRecordingIOS: true,
        playsInSilentModeIOS: true,
      });

      const { recording: newRecording } = await Audio.Recording.createAsync(
        Audio.RecordingOptionsPresets.HIGH_QUALITY
      );

      setRecording(newRecording);
      setIsRecording(true);
      setRecordingDuration(0);

      // Contador de duración
      durationIntervalRef.current = setInterval(() => {
        setRecordingDuration((prev) => prev + 1);
      }, 1000);
    } catch (error) {
      console.error('Error starting recording:', error);
      Alert.alert('Error', 'No se pudo iniciar la grabación');
    }
  };

  // Detener grabación y enviar
  const stopRecordingAndSend = async () => {
    if (!recording) return;

    try {
      await recording.stopAndUnloadAsync();
      const uri = recording.getURI();

      if (durationIntervalRef.current) {
        clearInterval(durationIntervalRef.current);
        durationIntervalRef.current = null;
      }

      setIsRecording(false);
      setRecording(null);

      if (uri) {
        await sendAudioMessage(uri, recordingDuration);
      }

      setRecordingDuration(0);
    } catch (error) {
      console.error('Error stopping recording:', error);
      Alert.alert('Error', 'No se pudo detener la grabación');
    }
  };

  // Enviar mensaje de audio
  const sendAudioMessage = async (audioUri: string, duration: number) => {
    const newMessage: Message = {
      id: generateUUID(),
      audioUri,
      audioDuration: duration,
      type: 'user',
      status: 'sending',
      timestamp: Date.now(),
    };

    setMessages((prev) => [...prev, newMessage]);

    try {
      // Convertir audio a base64
      const response = await fetch(audioUri);
      const blob = await response.blob();
      const reader = new FileReader();
      
      reader.onloadend = async () => {
        const base64Audio = reader.result as string;
        
        try {
          const webhookResponse = await axios.post(WEBHOOK_URL, {
            sessionId,
            message: `Audio message (${duration}s)`,
            type: 'audio',
            audio: base64Audio,
          });

          setMessages((prev) =>
            prev.map((msg) =>
              msg.id === newMessage.id ? { ...msg, status: 'sent' } : msg
            )
          );

          if (webhookResponse.data) {
            let agentResponses: Message[] = [];
            
            // Manejar respuesta como array o como objeto único
            if (Array.isArray(webhookResponse.data)) {
              agentResponses = webhookResponse.data.map((item: any) => ({
                id: generateUUID(),
                text: item.output || item.message || 'Sin respuesta',
                type: 'agent' as MessageType,
                status: 'sent' as MessageStatus,
                timestamp: Date.now(),
              }));
            } else if (webhookResponse.data.output || webhookResponse.data.message) {
              agentResponses = [{
                id: generateUUID(),
                text: webhookResponse.data.output || webhookResponse.data.message || 'Sin respuesta',
                type: 'agent' as MessageType,
                status: 'sent' as MessageStatus,
                timestamp: Date.now(),
              }];
            }
            
            if (agentResponses.length > 0) {
              setMessages((prev) => [...prev, ...agentResponses]);
            }
          }
        } catch (error) {
          console.error('Error sending audio:', error);
          setMessages((prev) =>
            prev.map((msg) =>
              msg.id === newMessage.id ? { ...msg, status: 'error' } : msg
            )
          );
          Alert.alert('Error', 'No se pudo enviar el audio');
        }
      };
      
      reader.readAsDataURL(blob);
    } catch (error) {
      console.error('Error processing audio:', error);
      setMessages((prev) =>
        prev.map((msg) =>
          msg.id === newMessage.id ? { ...msg, status: 'error' } : msg
        )
      );
      Alert.alert('Error', 'No se pudo procesar el audio');
    }
  };

  // Reproducir audio
  const playAudio = async (uri: string) => {
    try {
      const { sound } = await Audio.Sound.createAsync({ uri });
      await sound.playAsync();
    } catch (error) {
      console.error('Error playing audio:', error);
      Alert.alert('Error', 'No se pudo reproducir el audio');
    }
  };

  // Formatear tiempo
  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  // Renderizar mensaje
  const renderMessage = ({ item }: { item: Message }) => {
    const isUser = item.type === 'user';

    return (
      <View
        style={[
          styles.messageBubble,
          isUser ? styles.userBubble : styles.agentBubble,
        ]}
      >
        {item.text && <Text style={styles.messageText}>{item.text}</Text>}
        
        {item.audioUri && (
          <TouchableOpacity
            style={styles.audioPlayer}
            onPress={() => playAudio(item.audioUri!)}
          >
            <Ionicons name="play-circle" size={32} color="#fff" />
            <Text style={styles.audioDuration}>
              {formatTime(item.audioDuration || 0)}
            </Text>
          </TouchableOpacity>
        )}

        <View style={styles.messageFooter}>
          <Text style={styles.messageTime}>
            {new Date(item.timestamp).toLocaleTimeString('es-ES', {
              hour: '2-digit',
              minute: '2-digit',
            })}
          </Text>
          {isUser && (
            <View style={styles.statusIcon}>
              {item.status === 'sending' && (
                <ActivityIndicator size="small" color="#fff" />
              )}
              {item.status === 'sent' && (
                <Ionicons name="checkmark-done" size={16} color="#4CAF50" />
              )}
              {item.status === 'error' && (
                <Ionicons name="alert-circle" size={16} color="#f44336" />
              )}
            </View>
          )}
        </View>
      </View>
    );
  };

  return (
    <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Chat</Text>
        <Text style={styles.headerSubtitle}>
          Sesión: {sessionId.substring(0, 8)}...
        </Text>
      </View>

      <FlatList
        ref={flatListRef}
        data={messages}
        renderItem={renderMessage}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.messageList}
        onContentSizeChange={() => flatListRef.current?.scrollToEnd()}
        ListEmptyComponent={
          <View style={styles.emptyContainer}>
            <Ionicons name="chatbubbles-outline" size={64} color="#666" />
            <Text style={styles.emptyText}>
              Envía un mensaje para comenzar
            </Text>
          </View>
        }
      />

      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        keyboardVerticalOffset={0}
      >
        {isRecording && (
          <View style={styles.recordingIndicator}>
            <View style={styles.recordingDot} />
            <Text style={styles.recordingText}>
              Grabando... {formatTime(recordingDuration)}
            </Text>
          </View>
        )}

        <View style={styles.inputContainer}>
          <TouchableOpacity
            style={[
              styles.micButton,
              isRecording && styles.micButtonActive,
            ]}
            onPressIn={startRecording}
            onPressOut={stopRecordingAndSend}
          >
            <Ionicons
              name={isRecording ? 'stop-circle' : 'mic'}
              size={24}
              color="#fff"
            />
          </TouchableOpacity>

          <TextInput
            style={styles.textInput}
            value={inputText}
            onChangeText={setInputText}
            placeholder="Escribe un mensaje..."
            placeholderTextColor="#999"
            multiline
            maxLength={1000}
          />

          <TouchableOpacity
            style={[
              styles.sendButton,
              !inputText.trim() && styles.sendButtonDisabled,
            ]}
            onPress={sendTextMessage}
            disabled={!inputText.trim()}
          >
            <Ionicons name="send" size={20} color="#fff" />
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0a0a0a',
  },
  header: {
    backgroundColor: '#1a1a1a',
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#333',
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#fff',
  },
  headerSubtitle: {
    fontSize: 12,
    color: '#999',
    marginTop: 4,
  },
  messageList: {
    padding: 16,
    flexGrow: 1,
  },
  messageBubble: {
    maxWidth: '80%',
    padding: 12,
    borderRadius: 16,
    marginBottom: 12,
  },
  userBubble: {
    alignSelf: 'flex-end',
    backgroundColor: '#007AFF',
  },
  agentBubble: {
    alignSelf: 'flex-start',
    backgroundColor: '#333',
  },
  messageText: {
    fontSize: 16,
    color: '#fff',
    lineHeight: 22,
  },
  audioPlayer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  audioDuration: {
    fontSize: 14,
    color: '#fff',
  },
  messageFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 4,
    gap: 6,
  },
  messageTime: {
    fontSize: 11,
    color: '#ccc',
  },
  statusIcon: {
    width: 16,
    height: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingTop: 100,
  },
  emptyText: {
    fontSize: 16,
    color: '#666',
    marginTop: 16,
  },
  recordingIndicator: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#f44336',
    paddingVertical: 8,
    gap: 8,
  },
  recordingDot: {
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: '#fff',
  },
  recordingText: {
    fontSize: 14,
    color: '#fff',
    fontWeight: 'bold',
  },
  inputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    backgroundColor: '#1a1a1a',
    gap: 8,
    borderTopWidth: 1,
    borderTopColor: '#333',
  },
  micButton: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#333',
    alignItems: 'center',
    justifyContent: 'center',
  },
  micButtonActive: {
    backgroundColor: '#f44336',
  },
  textInput: {
    flex: 1,
    minHeight: 48,
    maxHeight: 100,
    backgroundColor: '#2a2a2a',
    borderRadius: 24,
    paddingHorizontal: 16,
    paddingVertical: 12,
    fontSize: 16,
    color: '#fff',
  },
  sendButton: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#007AFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  sendButtonDisabled: {
    backgroundColor: '#333',
    opacity: 0.5,
  },
});
