import { useEffect, useRef } from 'react';
import { useMap } from './mapHtml';

export default function MapBox(props) {
  const { html, receive } = useMap(props);
  const frame = useRef(null);
  useEffect(() => {
    const on = e => { if (e.source === frame.current?.contentWindow) receive(e.data); };
    window.addEventListener('message', on);
    return () => window.removeEventListener('message', on);
  });
  return <iframe ref={frame} title="Map" srcDoc={html} style={{ width: '100%', height: props.height || 280, border: 0, borderRadius: 14, margin: '8px 0' }} />;
}
