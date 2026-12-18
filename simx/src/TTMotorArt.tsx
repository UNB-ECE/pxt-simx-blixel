import { useId } from "react"

export function TTMotorArt({ mirrored, angle }: { mirrored: boolean; angle: number }) {
    const id = useId()
    return (
        <g transform={`scale(${mirrored ? -0.42 : 0.42} 0.42) translate(-294 -160)`}>
            <defs>
                <linearGradient id={id + "-metal"} x2="0" y2="1"><stop stopColor="#f1f4f6"/><stop offset=".45" stopColor="#b6c0c8"/><stop offset="1" stopColor="#78858e"/></linearGradient>
                <linearGradient id={id + "-yellow"} x2="0" y2="1"><stop stopColor="#ffe36a"/><stop offset="1" stopColor="#e9ad12"/></linearGradient>
            </defs>
            <g className="tt-motor-art-body" stroke="#59636b" strokeWidth="2">
                <rect x="340" y="103" width="166" height="114" rx="18" fill={`url(#${id}-metal)`}/>
                <path d="M365 114h112M365 205h112" stroke="#e9edf0" strokeWidth="3"/>
                <rect x="487" y="108" width="24" height="104" rx="7" fill="#e5e4db"/>
                <rect x="507" y="124" width="12" height="16" rx="2" fill="#b98b49"/>
                <rect x="507" y="176" width="12" height="16" rx="2" fill="#b98b49"/>
                <rect x="409" y="119" width="35" height="8" rx="4" fill="#6c777f"/>
                <rect x="409" y="193" width="35" height="8" rx="4" fill="#6c777f"/>
            </g>
            <g className="tt-motor-art-gearbox" stroke="#ad790c" strokeWidth="2.5">
                <path d="M91 91H328Q348 91 348 111V209Q348 229 328 229H91Q70 229 70 208V112Q70 91 91 91Z" fill={`url(#${id}-yellow)`}/>
                <rect x="82" y="103" width="254" height="114" rx="13" fill="none" stroke="#fce68a"/>
                <path d="M245 103v114M258 103v114" stroke="#d49a12"/>
                <path d="M98 91V76h36v15M98 229v15h36v-15" fill="#efbd29"/>
                <circle cx="116" cy="83" r="5" fill="#fff"/><circle cx="116" cy="237" r="5" fill="#fff"/>
                <g fill="#d9a11a"><circle cx="92" cy="111" r="5"/><circle cx="92" cy="209" r="5"/><circle cx="326" cy="111" r="5"/><circle cx="326" cy="209" r="5"/></g>
                <circle cx="160" cy="160" r="48" fill="#efbf2e"/><circle cx="160" cy="160" r="39" fill="#f9d65b"/>
            </g>
            <g transform="translate(160 160)">
                <g className="tt-motor-rotor" transform={`rotate(${(angle * 180 / Math.PI * (mirrored ? -1 : 1)).toFixed(2)} 0 0)`} data-pivot="0,0">
                    <g className="tt-motor-wheel">
                        <circle className="tt-motor-wheel-tire" r="72" fill="#14171d" stroke="#3a4150" strokeWidth="4"/>
                        <circle className="tt-motor-wheel-rim" r="48" fill="#d7dde6" stroke="#475569" strokeWidth="3"/>
                        <g stroke="#475569" strokeWidth="7" strokeLinecap="round">
                            <path d="M-40 0H40M-20 -34.64L20 34.64M-20 34.64L20 -34.64"/>
                        </g>
                        <circle className="tt-motor-wheel-hub" r="14" fill="#334155"/>
                    </g>
                </g>
            </g>
            <g stroke="#d19b16" strokeWidth="3" strokeLinecap="round"><path d="M207 117h24M211 128h20M207 203h24M211 192h20M274 120h48M274 200h48"/></g>
        </g>
    )
}
