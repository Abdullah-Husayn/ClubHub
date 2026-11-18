/**
 * AnimatedBackground
 * Renders an SVG canvas with floating sport-ball icons + geometric
 * blobs that drift slowly, giving the login/signup pages a lively
 * feel without hurting performance (pure CSS animations, no JS loop).
 */
export default function AnimatedBackground() {
    return (
        <div className="bg-anim" aria-hidden="true">
            {/* Large soft gradient blobs */}
            <span className="blob blob-1" />
            <span className="blob blob-2" />
            <span className="blob blob-3" />

            {/* Floating sport icons */}
            <svg className="bg-svg" viewBox="0 0 1440 900" preserveAspectRatio="xMidYMid slice">
                {/* Football */}
                <text className="bg-icon fi-1" x="8%"  y="18%" fontSize="52">⚽</text>
                {/* Basketball */}
                <text className="bg-icon fi-2" x="85%" y="12%" fontSize="44">🏀</text>
                {/* Tennis */}
                <text className="bg-icon fi-3" x="72%" y="78%" fontSize="40">🎾</text>
                {/* Padel */}
                <text className="bg-icon fi-4" x="18%" y="82%" fontSize="48">🏓</text>
                {/* Volleyball */}
                <text className="bg-icon fi-5" x="92%" y="50%" fontSize="38">🏐</text>
                {/* Badminton */}
                <text className="bg-icon fi-6" x="4%"  y="55%" fontSize="36">🏸</text>
                {/* Swimming */}
                <text className="bg-icon fi-7" x="50%" y="6%"  fontSize="42">🏊</text>
                {/* Boxing */}
                <text className="bg-icon fi-8" x="60%" y="90%" fontSize="36">🥊</text>

                {/* Decorative rings */}
                <circle cx="200" cy="150" r="90" fill="none" stroke="rgba(21,128,61,0.08)" strokeWidth="2" className="ring r1"/>
                <circle cx="1240" cy="700" r="120" fill="none" stroke="rgba(21,128,61,0.07)" strokeWidth="2" className="ring r2"/>
                <circle cx="720" cy="820" r="70" fill="none" stroke="rgba(21,128,61,0.06)" strokeWidth="1.5" className="ring r3"/>

                {/* Dashed diagonal lines */}
                <line x1="0" y1="900" x2="400" y2="0" stroke="rgba(21,128,61,0.05)" strokeWidth="1" strokeDasharray="8 12"/>
                <line x1="1440" y1="900" x2="1040" y2="0" stroke="rgba(21,128,61,0.05)" strokeWidth="1" strokeDasharray="8 12"/>
            </svg>
        </div>
    );
}
