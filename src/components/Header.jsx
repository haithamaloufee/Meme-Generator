import memeLogo from "../assets/meme.png";

export default function Header() {
  return (
    <header className="site-header">
      <div className="brand-lockup">
        <div className="brand-mark">
          <img src={memeLogo} alt="" />
        </div>
        <div>
          <p className="eyebrow">React + Imgflip templates</p>
          <h1>Meme Generator</h1>
        </div>
      </div>
      <p className="header-copy">
        Write captions, shuffle templates, and preview a polished meme in
        seconds.
      </p>
    </header>
  );
}
