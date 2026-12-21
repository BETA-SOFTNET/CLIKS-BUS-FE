import { CalendarDays, Sparkles } from 'lucide-react';
import './PartnerLaunchDesk.css';

function LaunchIllustration() {
    return (
        <svg className="pld-rocket" viewBox="0 0 300 190" aria-hidden="true">
            <defs>
                <linearGradient id="pld-hull">
                    <stop stopColor="#b5ead7" />
                    <stop offset=".38" stopColor="white" />
                    <stop offset=".65" stopColor="#f6fffb" />
                    <stop offset="1" stopColor="#91d7bc" />
                </linearGradient>
                <linearGradient id="pld-green" x2="1" y2="1">
                    <stop stopColor="#43dc93" />
                    <stop offset="1" stopColor="#007651" />
                </linearGradient>
            </defs>
            <circle cx="150" cy="98" r="83" fill="#effbf5" />
            <path fill="#cff4e3" d="M16 163q1-19 23-18a28 28 0 0 1 54-8q24-12 40 5h34q19-20 39-4a29 29 0 0 1 55 7q22-1 23 18Z" />
            <path fill="#ffbb43" d="M136 124q0 20 14 39 14-19 14-39" />
            <path fill="#fff4ab" d="M143 124l7 25 7-25" />
            <g fill="url(#pld-green)">
                <path d="M130 78q-31 16-28 57l29-23zm40 0q31 16 28 57l-29-23z" />
                <path d="M129 111h42l-5 17h-32z" />
            </g>
            <path fill="url(#pld-hull)" stroke="#8bccb2" d="M150 5Q109 42 129 116H171Q191 42 150 5Z" />
            <path fill="url(#pld-green)" d="M150 4q-15 13-22 35 22-6 44 0-7-22-22-35M150 91q-9 14 0 44 9-30 0-44" />
            <circle cx="150" cy="64" r="16" fill="#08765b" stroke="#47cd93" strokeWidth="5" />
            <path d="M142 63q1-6 7-7" stroke="white" strokeWidth="3" strokeLinecap="round" fill="none" />
            <path fill="#e5faf0" stroke="#c0efdb" d="M32 170q4-13 26-12 9-24 34-12 19-19 42 11 16-14 32 0 21-29 42-11 25-12 34 12 22-1 26 12Q150 194 32 170Z" />
            <path fill="white" d="M72 180q6-15 26-11 10-20 32-6 20-23 40 0 22-14 32 6 20-4 26 11Z" />
            <path fill="#14b879" d="M70 40q1 10 10 11-9 1-10 11-1-10-10-11 9-1 10-11M235 72l3 8 8 3-8 3-3 8-3-8-8-3 8-3Z" />
            <path fill="#fbb43c" d="M207 22l3 8 8 3-8 3-3 8-3-8-8-3 8-3ZM87 85l2 6 6 2-6 2-2 6-2-6-6-2 6-2Z" />
            <circle cx="45" cy="87" r="3" fill="#89dab5" />
            <circle cx="253" cy="54" r="3" fill="#89dab5" />
        </svg>
    );
}

export default function PartnerLaunchDesk() {
    return (
        <div className="pld-page">
            <section className="pld-card" aria-labelledby="pld-title">
                <LaunchIllustration />
                <h1 id="pld-title">Partner Launch Desk (PLD)</h1>
                <div className="pld-status">
                    <span><CalendarDays size={18} aria-hidden="true" />Coming Soon</span>
                </div>
                <div className="pld-note">
                    <Sparkles size={20} aria-hidden="true" />
                    Stay tuned! Something exciting is on the way.
                </div>
            </section>
        </div>
    );
}
