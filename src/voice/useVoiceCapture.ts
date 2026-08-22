import {
  ExpoSpeechRecognitionModule,
  useSpeechRecognitionEvent,
} from '@jamsch/expo-speech-recognition'
import { useCallback, useState } from 'react'

/**
 * Hold-to-talk capture using the phone's own speech recognition.
 *
 * Recognition runs on-device where the hardware supports it, so the audio never
 * leaves the phone and transcription keeps working with no signal. Only the
 * resulting text is sent anywhere (docs/PRD.md §6).
 *
 * The record button must never show an error for a network problem — that is
 * the caller's job to handle by queueing the transcript.
 */

export type VoiceCaptureState = 'idle' | 'listening' | 'denied'

export function useVoiceCapture(onTranscript: (transcript: string) => void) {
  const [state, setState] = useState<VoiceCaptureState>('idle')
  const [partial, setPartial] = useState('')

  useSpeechRecognitionEvent('result', (event) => {
    const text = event.results[0]?.transcript ?? ''
    if (event.isFinal) {
      setPartial('')
      if (text.trim() !== '') onTranscript(text.trim())
    } else {
      setPartial(text)
    }
  })

  useSpeechRecognitionEvent('end', () => {
    setState((current) => (current === 'denied' ? current : 'idle'))
    setPartial('')
  })

  useSpeechRecognitionEvent('error', () => {
    // Recognition failures are not surfaced as errors — the user simply gets
    // nothing back and types instead. An error banner on a record button
    // teaches people not to press it.
    setState((current) => (current === 'denied' ? current : 'idle'))
    setPartial('')
  })

  const start = useCallback(async () => {
    const permission = await ExpoSpeechRecognitionModule.requestPermissionsAsync()
    if (!permission.granted) {
      setState('denied')
      return
    }

    setPartial('')
    setState('listening')
    ExpoSpeechRecognitionModule.start({
      lang: 'en-US',
      interimResults: true,
      continuous: false,
      // Required, not preferred. With this false, iOS may send the audio to
      // Apple's servers for recognition — which would contradict the promise
      // made in the microphone permission prompt and in docs/PRD.md §6. If a
      // device cannot recognise locally we would rather voice be unavailable
      // than quietly upload a customer's voice.
      requiresOnDeviceRecognition: true,
      addsPunctuation: true,
    })
  }, [])

  const stop = useCallback(() => {
    ExpoSpeechRecognitionModule.stop()
  }, [])

  return { state, partial, start, stop }
}
