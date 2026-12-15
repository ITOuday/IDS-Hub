export function IdsLogo({ animated = false }: { animated?: boolean }) {
  return <svg className={animated ? "ids-logo animated-logo" : "ids-logo"} viewBox="0 0 700 280" fill="none" role="img" aria-label="IDS logo">
    <g className="logo-letters" fill="currentColor">
      <path className="logo-i" d="M59 4H107V209Q107 240 136 239V250H88Q59 250 59 214Z" />
      <path className="logo-d" fillRule="evenodd" d="M148 4H261C365 4 417 67 398 156L317 237Q289 250 245 250H177V42Q177 14 148 15ZM226 20V229Q248 236 269 231C320 219 345 177 346 125C347 63 321 17 266 19Q244 17 226 20Z" />
      <path className="logo-s" d="M590 108C620 128 660 146 675 175C700 222 655 275 590 274C554 275 515 266 499 250L498 190Q498 183 504 182H509C516 231 542 255 578 255C611 255 631 239 630 213C629 186 597 174 566 155H623L582 114Z" />
    </g>
    <g className="logo-bolt"><path className="bolt-upper" d="M578 0H657L523 122L485 95Z" /><path className="bolt-fold" d="M523 122L546 101L582 135L456 123Z" /><path className="bolt-lower" d="M456 123L509 135L359 280H306Z" /></g>
  </svg>;
}