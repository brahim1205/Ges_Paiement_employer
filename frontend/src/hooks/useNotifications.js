import { useState, useCallback } from 'react';

export const useNotifications = () => {
  const [notifications, setNotifications] = useState([]);

  const removeNotification = useCallback((id) => {
    setNotifications(prev => prev.filter(notif => notif.id !== id));
  }, []);

  const addNotification = useCallback((message, type = 'info', duration = 5000, playSound = false) => {
    const id = Date.now() + Math.random();
    const notification = {
      id,
      message,
      type, // 'success', 'error', 'warning', 'info'
      duration
    };

    setNotifications(prev => [...prev, notification]);

    // Play sound for notifications
    if (playSound) {
      if (type === 'success') {
        try {
          // Use Speech Synthesis API for vocal feedback
          if ('speechSynthesis' in window) {
            const utterance = new SpeechSynthesisUtterance('Succès');
            utterance.lang = 'fr-FR'; // French language
            utterance.volume = 0.8;
            utterance.rate = 1;
            utterance.pitch = 1;

            // Try to use a French voice if available
            const voices = speechSynthesis.getVoices();
            const frenchVoice = voices.find(voice => voice.lang.startsWith('fr'));
            if (frenchVoice) {
              utterance.voice = frenchVoice;
            }

            speechSynthesis.speak(utterance);
          } else {
            // Fallback to notification sound
            playNotificationSound();
          }
        } catch (error) {
          // Fallback to notification sound
          playNotificationSound();
        }
      } else if (type === 'error') {
        try {
          // Use Speech Synthesis API for error feedback
          if ('speechSynthesis' in window) {
            const utterance = new SpeechSynthesisUtterance('Échec');
            utterance.lang = 'fr-FR'; // French language
            utterance.volume = 0.8;
            utterance.rate = 1;
            utterance.pitch = 0.8; // Slightly lower pitch for error

            // Try to use a French voice if available
            const voices = speechSynthesis.getVoices();
            const frenchVoice = voices.find(voice => voice.lang.startsWith('fr'));
            if (frenchVoice) {
              utterance.voice = frenchVoice;
            }

            speechSynthesis.speak(utterance);
          } else {
            // Fallback to error sound
            playErrorSound();
          }
        } catch (error) {
          // Fallback to error sound
          playErrorSound();
        }
      } else {
        // For info and warning notifications, play a pleasant notification sound
        playNotificationSound();
      }
    }

    function playBeepSound() {
      try {
        const audioContext = new (window.AudioContext || window.webkitAudioContext)();
        if (audioContext.state === 'suspended') {
          audioContext.resume().then(() => playBeep(audioContext));
        } else {
          playBeep(audioContext);
        }

        function playBeep(audioContext) {
          const oscillator = audioContext.createOscillator();
          const gainNode = audioContext.createGain();
          oscillator.connect(gainNode);
          gainNode.connect(audioContext.destination);
          oscillator.frequency.setValueAtTime(800, audioContext.currentTime);
          gainNode.gain.setValueAtTime(0.1, audioContext.currentTime);
          gainNode.gain.exponentialRampToValueAtTime(0.01, audioContext.currentTime + 0.2);
          oscillator.start(audioContext.currentTime);
          oscillator.stop(audioContext.currentTime + 0.2);
        }
      } catch (error) {
      }
    }

    function playErrorSound() {
      try {
        const audioContext = new (window.AudioContext || window.webkitAudioContext)();
        if (audioContext.state === 'suspended') {
          audioContext.resume().then(() => playError(audioContext));
        } else {
          playError(audioContext);
        }

        function playError(audioContext) {
          const oscillator = audioContext.createOscillator();
          const gainNode = audioContext.createGain();
          oscillator.connect(gainNode);
          gainNode.connect(audioContext.destination);
          oscillator.frequency.setValueAtTime(300, audioContext.currentTime);
          gainNode.gain.setValueAtTime(0.1, audioContext.currentTime);
          gainNode.gain.exponentialRampToValueAtTime(0.01, audioContext.currentTime + 0.5);
          oscillator.start(audioContext.currentTime);
          oscillator.stop(audioContext.currentTime + 0.5);
        }
      } catch (error) {
      }
    }

    function playNotificationSound() {
      try {
        const audioContext = new (window.AudioContext || window.webkitAudioContext)();
        if (audioContext.state === 'suspended') {
          audioContext.resume().then(() => playNotification(audioContext));
        } else {
          playNotification(audioContext);
        }

        function playNotification(audioContext) {
          // Create a pleasant iPhone-like notification sound
          const oscillator1 = audioContext.createOscillator();
          const oscillator2 = audioContext.createOscillator();
          const gainNode = audioContext.createGain();
          const filter = audioContext.createBiquadFilter();

          // Connect nodes
          oscillator1.connect(filter);
          oscillator2.connect(filter);
          filter.connect(gainNode);
          gainNode.connect(audioContext.destination);

          // Configure filter for a softer sound
          filter.type = 'lowpass';
          filter.frequency.setValueAtTime(1000, audioContext.currentTime);

          // Configure oscillators for a pleasant chime
          oscillator1.frequency.setValueAtTime(800, audioContext.currentTime);
          oscillator1.frequency.exponentialRampToValueAtTime(600, audioContext.currentTime + 0.1);

          oscillator2.frequency.setValueAtTime(1000, audioContext.currentTime);
          oscillator2.frequency.exponentialRampToValueAtTime(800, audioContext.currentTime + 0.1);

          // Configure gain for smooth fade
          gainNode.gain.setValueAtTime(0, audioContext.currentTime);
          gainNode.gain.linearRampToValueAtTime(0.3, audioContext.currentTime + 0.01);
          gainNode.gain.exponentialRampToValueAtTime(0.01, audioContext.currentTime + 0.3);

          // Start and stop oscillators
          oscillator1.start(audioContext.currentTime);
          oscillator2.start(audioContext.currentTime);
          oscillator1.stop(audioContext.currentTime + 0.3);
          oscillator2.stop(audioContext.currentTime + 0.3);
        }
      } catch (error) {
        // Fallback to simple beep
        playBeepSound();
      }
    }

    // Auto-remove after duration
    if (duration > 0) {
      setTimeout(() => {
        removeNotification(id);
      }, duration);
    }

    return id;
  }, [removeNotification]);

  const clearAll = useCallback(() => {
    setNotifications([]);
  }, []);

  return {
    notifications,
    addNotification,
    removeNotification,
    clearAll,
    success: (message, duration) => addNotification(message, 'success', duration),
    error: (message, duration) => addNotification(message, 'error', duration),
    warning: (message, duration) => addNotification(message, 'warning', duration),
    info: (message, duration) => addNotification(message, 'info', duration)
  };
};