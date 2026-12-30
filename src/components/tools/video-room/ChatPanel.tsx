import { useEffect, useRef } from 'react';
import { MessageSquare, Send } from 'lucide-react';
import { MAX_CHAT_LENGTH, type useMeetingChat } from './meeting-chat';

const timeLabel = new Intl.DateTimeFormat('id-ID', { hour: '2-digit', minute: '2-digit' });

export function ChatPanel({ chat, online }: { chat: ReturnType<typeof useMeetingChat>; online: boolean }) {
  const list = useRef<HTMLDivElement>(null);
  const keepEndInView = useRef(true);
  useEffect(() => {
    if (list.current && (keepEndInView.current || chat.messages.at(-1)?.own)) {
      list.current.scrollTop = list.current.scrollHeight;
    }
  }, [chat.messages]);

  return <>
    <div ref={list} className="video-room__chat-log" role="log" aria-label="Pesan rapat" aria-live="polite" onScroll={(event) => {
      const { scrollHeight, scrollTop, clientHeight } = event.currentTarget;
      keepEndInView.current = scrollHeight - scrollTop - clientHeight < 48;
    }}>
      {!chat.messages.length && <div className="video-room__chat-empty">
        <MessageSquare size={25} aria-hidden="true" />
        <p>Belum ada pesan</p>
        <span>Pesan hanya tersedia bagi peserta yang sedang bergabung.</span>
      </div>}
      {chat.messages.map((message) => <div key={message.id} className="video-room__message" data-own={message.own}>
        <div><strong>{message.sender}</strong><time dateTime={new Date(message.at).toISOString()}>{timeLabel.format(message.at)}</time></div>
        <p>{message.text}</p>
      </div>)}
    </div>
    <form className="video-room__composer" onSubmit={(event) => { event.preventDefault(); void chat.send(); }}>
      {chat.error && <p role="alert">{chat.error}</p>}
      {!online && <p role="status">Pesan dapat dikirim setelah tersambung kembali.</p>}
      <div>
        <input aria-label="Tulis pesan" placeholder="Tulis pesan…" value={chat.draft} maxLength={MAX_CHAT_LENGTH}
          onChange={(event) => chat.setDraft(event.target.value)} />
        <button type="submit" aria-label="Kirim pesan" disabled={!online || chat.sending || !chat.draft.trim()}><Send size={17} aria-hidden="true" /></button>
      </div>
    </form>
  </>;
}
