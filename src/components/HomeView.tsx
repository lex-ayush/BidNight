import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, Gavel, LogIn, Plus, Sparkles } from 'lucide-react';
import { AVATAR_OPTIONS, PLAYER_COLORS, createDefaultCustomTemplate, createSuperheroTemplate, createSuperheroesCivilWarTemplate } from '../../shared/templates';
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
  const color = initialColor;
  const [code, setCode] = useState(initialRoomCode);
  const [flow, setFlow] = useState<'home' | 'name' | 'template' | 'custom'>('home');
  const homeRef = useRef<HTMLElement>(null);

  useEffect(() => {
    const nodes = homeRef.current?.querySelectorAll<HTMLElement>('[data-reveal]');
    if (!nodes?.length) return;
    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-visible');
          observer.unobserve(entry.target);
        }
      });
    }, { threshold: 0.16 });
    nodes.forEach((node) => observer.observe(node));
    return () => observer.disconnect();
  }, [flow]);

  const create = async (config: GameConfig) => onCreateRoom({ playerName: name.trim(), playerAvatar: avatar, playerColor: color, config: { ...config, currencyName: 'Dollars', currencySymbol: '$' } });
  const join = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!name.trim() || !code.trim()) return;
    await onJoinRoom({ roomCode: code.trim().toUpperCase(), playerName: name.trim(), playerAvatar: avatar, playerColor: color });
  };

  return <main className="home-shell" ref={homeRef}>
    <div className="home-glow home-glow-one"/><div className="home-glow home-glow-two"/>
    <nav className="home-nav"><a href="/" className="brand"><span className="brand-mark"><Gavel size={18}/></span> BIDNIGHT</a><span className="live-pill"><i/> LIVE AUCTION PARTY</span></nav>
    {error && <div className="home-error">{error}</div>}
    {flow === 'home' && <section className="hero-view animate-in">
      <h1>Make tonight<br/><span>A Bidding Night</span></h1>
      <div className="hero-kicker"><Sparkles size={14}/> THE NIGHT IS YOURS</div>
      <p className="hero-copy">Gather your people. Build your dream lineup.<br className="desktop-break"/> The highest bid takes it home.</p>
      <div className="action-row"><button className="primary-action" onClick={()=>setFlow('name')}><Plus size={18}/> Create room <ArrowRight size={17}/></button>
        <form onSubmit={join} className="join-action"><input aria-label="Your username" value={name} onChange={e=>setName(e.target.value)} maxLength={24} placeholder="YOUR NAME"/><input aria-label="Room code" value={code} onChange={e=>setCode(e.target.value.toUpperCase())} maxLength={8} placeholder="ROOM CODE"/><button disabled={loading || !code.trim() || !name.trim()}><LogIn size={17}/> Join room</button></form>
      </div>
      <div className="promise-row"><span>No registration</span><i/><span>No advertisements</span><i/><span>No paywall</span></div>
    </section>}
    {flow === 'home' && <section className="details-section">
      <div className="details-intro reveal-block" data-reveal><span className="section-eyebrow">A BETTER KIND OF GAME NIGHT</span><h2>Big energy.<br/><span>Simple rules.</span></h2><p>BidNight turns any group chat into a live, friendly auction. Bring your friends, compete for the items you love, and see what your team looks like when the night is over.</p></div>
      <div className="details-grid">
        <article className="detail-card reveal-block" data-reveal><span className="detail-number">01</span><h3>Make a room</h3><p>Choose Superhero Builder, draft Marvel and DC icons in Superheroes Civil War, or build a custom game with your own lots and rules.</p></article>
        <article className="detail-card reveal-block" data-reveal><span className="detail-number">02</span><h3>Bring everyone in</h3><p>Share a room code or invite link. Players join from their own devices and start with the same virtual balance.</p></article>
        <article className="detail-card reveal-block" data-reveal><span className="detail-number">03</span><h3>Bid together, live</h3><p>Every bid updates the room in real time. A final second bid can add time, so everyone gets a fair chance to respond.</p></article>
        <article className="detail-card reveal-block" data-reveal><span className="detail-number">04</span><h3>See what you built</h3><p>Track your balance and collection as lots are won. When the auction ends, compare everyone’s finished lineup.</p></article>
      </div>
      <div className="details-foot reveal-block" data-reveal><Gavel size={20}/><p><b>Made for your group.</b> No downloads, no complicated setup—just a room, a few friends, and a little friendly competition.</p></div>
    </section>}
    {flow === 'home' && <footer className="home-footer"><span>ABOUT BIDNIGHT</span><p>A fast, friendly auction game for the people you want around your table.<br/>Made by Ayush.<br/><a href="mailto:ayush.dxt10@gmail.com">ayush.dxt10@gmail.com</a></p></footer>}
    {flow === 'name' && <section className="flow-card animate-in"><button className="back-link" onClick={()=>setFlow('home')}><ArrowLeft size={16}/> Back</button><div className="step-label">STEP 01 / 02</div><h2>Who’s bidding?</h2><p>Pick a name your friends will recognize.</p><input className="flow-input" autoFocus maxLength={24} value={name} onChange={e=>setName(e.target.value)} placeholder="Your username" onKeyDown={e=>{if(e.key==='Enter'&&name.trim())setFlow('template')}}/><div className="avatar-picks">{AVATAR_OPTIONS.map(a=><button aria-label={`Avatar ${a}`} className={avatar===a?'selected':''} key={a} onClick={()=>setAvatar(a)}>{a}</button>)}</div><button className="primary-action full" disabled={!name.trim()} onClick={()=>setFlow('template')}>Choose a game <ArrowRight size={17}/></button></section>}
    {flow === 'template' && <section className="flow-card template-card animate-in"><button className="back-link" onClick={()=>setFlow('name')}><ArrowLeft size={16}/> Back</button><div className="step-label">STEP 02 / 02</div><h2>Set the stage.</h2><p>Choose how tonight’s auction begins.</p><button className="template-choice" disabled={loading} onClick={()=>void create(createSuperheroTemplate())}><span className="template-emoji">🦸</span><span><b>Superhero Builder</b><small>Build a hero, one power at a time.</small></span><ArrowRight size={18}/></button><button className="template-choice" disabled={loading} onClick={()=>void create(createSuperheroesCivilWarTemplate())}><span className="template-emoji">⚔️</span><span><b>Superheroes Civil War</b><small>Draft 15 iconic Marvel and DC heroes and villains.</small></span><ArrowRight size={18}/></button><button className="template-choice disabled-choice" disabled><span className="template-emoji">✦</span><span><b>More templates</b><small>New worlds are on the way.</small></span><span className="coming-soon">COMING SOON</span></button><button className="custom-link" disabled={loading} onClick={()=>setFlow('custom')}>Or create a custom game <ArrowRight size={15}/></button></section>}
    {flow === 'custom' && <section className="custom-flow animate-in"><button className="back-link" onClick={()=>setFlow('template')}><ArrowLeft size={16}/> Back to templates</button><CustomGameEditor initialConfig={createDefaultCustomTemplate()} onSave={create} onCancel={()=>setFlow('template')} submitLabel={loading?'Creating room…':'Create room'}/></section>}
  </main>;
}
