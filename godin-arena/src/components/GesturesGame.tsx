import React, { useEffect, useRef, useState } from 'react';
import { Camera } from 'lucide-react';

const PROMPTS = [
  'Cara de "junta que pudo ser correo"',
  'Gesto de "ya se cayó el sistema"',
  'Expresión de "viernes 5:59 pm"',
  'Cara de "sí leí el PDF"',
];

export default function GesturesGame({
  consentCamera,
  onFinish,
}: {
  consentCamera: boolean;
  onFinish: (points: number) => void;
}) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const mountedRef = useRef(true);
  const [prompt] = useState(PROMPTS[Math.floor(Math.random() * PROMPTS.length)]);
  const [cameraOn, setCameraOn] = useState(false);

  const startCamera = async () => {
    if (!consentCamera) return alert('Activa el consentimiento de cámara en el registro.');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user' } });
      if (!mountedRef.current) return stream.getTracks().forEach((t) => t.stop());
      streamRef.current?.getTracks().forEach((t) => t.stop());
      streamRef.current = stream;
      if (videoRef.current) videoRef.current.srcObject = stream;
      setCameraOn(true);
    } catch {
      alert('No se pudo abrir la cámara (revisa permisos o HTTPS).');
    }
  };

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      streamRef.current?.getTracks().forEach((t) => t.stop());
    };
  }, []);

  return (
    <div className="space-y-3">
      <div className="bg-slate-900 p-4 rounded-xl">
        <div className="text-xs text-indigo-400">Reto de caras y gestos</div>
        <div className="font-bold text-base mt-1">{prompt}</div>
      </div>

      <video ref={videoRef} autoPlay playsInline muted className="w-full rounded-xl bg-slate-900 aspect-video" />

      <div className="grid grid-cols-2 gap-2">
        <button
          onClick={startCamera}
          className="py-3 rounded-xl bg-slate-800 flex items-center justify-center gap-2 text-sm"
        >
          <Camera className="w-4 h-4" /> {cameraOn ? 'Cámara activa' : 'Activar cámara'}
        </button>
        <button
          onClick={() => onFinish(25)}
          className="py-3 rounded-xl bg-emerald-600 font-semibold text-sm"
        >
          Validar gesto (+25)
        </button>
      </div>
    </div>
  );
}