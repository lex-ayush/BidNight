import { useState } from 'react';
import { ArrowLeft, ArrowRight, Gavel, LogIn, Plus, Sparkles, Users } from 'lucide-react';
import { AVATAR_OPTIONS, PLAYER_COLORS, createDefaultCustomTemplate, createSuperheroTemplate } from '../../shared/templates';
import type { CreateRoomPayload, GameConfig, JoinRoomPayload } from '../../shared/types';
import { CustomGameEditor } from './CustomGameEditor';

interface HomeViewProps {
  initialRoomCode?: string; initialName?: string; initialAvatar?: string; initialColor?: string;
  onCreateRoom: (payload: CreateRoomPayload) => Promise<void>;
  onJoinRoom: (payload: JoinRoomPayload) => Promise<void>; loading: boolean; error: string | null;
}

export function HomeView({ initialRoomCode = '', initialName = '', initialAvatar = AVATAR_OPTIONS[0], initialColor = PLAYER_COLORS[0], onCreateRoom, onJoinRoom, loading, error }: HomeViewProps) {
  const [name, setName] = useState(initialName);
  const [avatar, setAvatar] = useState(initialAvatar);
  const [color, setColor] = useState(initialColor);
  const [code, setCode] = useState(initialRoomCode);
  const [flow, setFlow] = useState<'home' | 'name' | 'template' | 'custom'>('home');

  const create = async (config: GameConfig) => onCreateRoom({ playerName: name.trim(), playerAvatar: avatar, playerColor: color, config: { ...config, currencyName: 'Dollars', currencySymbol: '$' } });
  const join = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!name.trim() || !code.trim()) return;
    await onJoinRoom({ roomCode: code.trim().toUpperCase(), playerName: name.trim(), playerAvatar: avatar, playerColor: color });
  };

  return <main className="home-shell">
    <div className="home-glow home-glow-one"/><div className="home-glow home-glow-two"/>
    <nav className="home-nav"><a href="/" className="brand"><span className="brand-mark"><Gavel size={18}/></span> BIDNIGHT</a><span className="live-pill"><i/> LIVE AUCTION PARTY</span></nav>
    {error && <div className="home-error">{error}</div>}
    {flow === 'home' && <section className="hero-view animate-in">
      <div className="hero-kicker"><Sparkles size={14}/> THE NIGHT IS YOURS</div>
      <h1>Make it a<br/><span>bidding night.</span></h1>
      <p className="hero-copy">Gather your people. Build your dream lineup.<br className="desktop-break"/> The highest bid takes it home.</p>
      <div className="action-row"><button className="primary-action" onClick={()=>setFlow('name')}><Plus size={18}/> Create room <ArrowRight size={17}/></button>
        <form onSubmit={join} className="join-action"><input aria-label="Your username" value={name} onChange={e=>setName(e.target.value)} maxLength={24} placeholder="YOUR NAME"/><input aria-label="Room code" value={code} onChange={e=>setCode(e.target.value.toUpperCase())} maxLength={8} placeholder="ROOM CODE"/><button disabled={loading || !code.trim() || !name.trim()}><LogIn size={17}/> Join room</button></form>
      </div>
      <div className="feature-strip"><div><span className="feature-icon">01</span><span><b>Bring your crew</b><small>Private rooms, one code</small></span></div><div><span className="feature-icon">02</span><span><b>Bid in real time</b><small>Every second counts</small></span></div><div><span className="feature-icon">03</span><span><b>Build your legend</b><small>Win your perfect lineup</small></span></div></div>
      <footer className="home-footer"><span>ABOUT BIDNIGHT</span><p>A fast, friendly auction game for the people you want around your table.</p></footer>
    </section>}
    {flow === 'name' && <section className="flow-card animate-in"><button className="back-link" onClick={()=>setFlow('home')}><ArrowLeft size={16}/> Back</button><div className="step-label">STEP 01 / 02</div><h2>Who’s bidding?</h2><p>Pick a name your friends will recognize.</p><input className="flow-input" autoFocus maxLength={24} value={name} onChange={e=>setName(e.target.value)} placeholder="Your username" onKeyDown={e=>{if(e.key==='Enter'&&name.trim())setFlow('template')}}/><div className="avatar-picks">{AVATAR_OPTIONS.map(a=><button aria-label={`Avatar ${a}`} className={avatar===a?'selected':''} key={a} onClick={()=>setAvatar(a)}>{a}</button>)}</div><button className="primary-action full" disabled={!name.trim()} onClick={()=>setFlow('template')}>Choose a game <ArrowRight size={17}/></button></section>}
    {flow === 'template' && <section className="flow-card template-card animate-in"><button className="back-link" onClick={()=>setFlow('name')}><ArrowLeft size={16}/> Back</button><div className="step-label">STEP 02 / 02</div><h2>Set the stage.</h2><p>Choose how tonight’s auction begins.</p><button className="template-choice" disabled={loading} onClick={()=>void create(createSuperheroTemplate())}><span className="template-emoji">🦸</span><span><b>Superhero</b><small>Build a hero, one power at a time.</small></span><ArrowRight size={18}/></button><button className="template-choice disabled-choice" disabled><span className="template-emoji">✦</span><span><b>More templates</b><small>New worlds are on the way.</small></span><span className="coming-soon">COMING SOON</span></button><button className="custom-link" disabled={loading} onClick={()=>setFlow('custom')}>Or create a custom game <ArrowRight size={15}/></button></section>}
    {flow === 'custom' && <section className="custom-flow animate-in"><button className="back-link" onClick={()=>setFlow('template')}><ArrowLeft size={16}/> Back to templates</button><CustomGameEditor initialConfig={createDefaultCustomTemplate()} onSave={create} onCancel={()=>setFlow('template')} submitLabel={loading?'Creating room…':'Create room'}/></section>}
  </main>;
}
