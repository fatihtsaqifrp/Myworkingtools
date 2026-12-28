// The same illustrations identify a category in both grid and list views.
const illustrations = {
  Gambar: (
    <>
      <rect x="12" y="13" width="53" height="43" rx="6" fill="#fff"/>
      <rect x="18" y="19" width="41" height="28" rx="2" fill="#94dfff"/>
      <circle cx="29" cy="28" r="5" fill="#ffda57" strokeWidth="2"/>
      <path d="M18 41l12-7 8 5 10-12 11 10v10H18z" fill="#49ce99"/>
      <path d="M56 12q7-11 13-3t-13 15Q37 8 48 6q5-1 8 6Z" fill="#ff8289"/>
    </>
  ),
  PDF: (
    <>
      <path d="M19 5h28l13 14v38a6 6 0 0 1-6 6H19a6 6 0 0 1-6-6V11a6 6 0 0 1 6-6Z" fill="white"/>
      <path d="M46 5v15h14" fill="#ffc8bc"/>
      <path d="M23 17h13M23 24h17"/>
      <rect x="23" y="32" width="48" height="24" rx="6" fill="#ff665e"/>
      <path d="M31 49V39h4a3 3 0 0 1 0 6h-4m12-6v10h3q5 0 5-5t-5-5Zm14 10V39h7m-7 5h5" stroke="white" strokeWidth="2.6"/>
    </>
  ),
  Dokumen: (
    <>
      <rect x="12" y="13" width="40" height="48" rx="5" fill="#70abff" transform="rotate(-12 32 37)"/>
      <rect x="21" y="6" width="40" height="49" rx="5" fill="#fff"/>
      <path d="M29 17h17m-17 9h24m-24 8h15" stroke="#467cdf"/>
      <path d="m42 49 18-26q4-6 10-1t1 10L53 56l-14 6z" fill="#ffd358"/>
      <path d="m42 49 11 7m5-29 11 8M39 62l5-2"/>
    </>
  ),
  'Office Suite': (
    <>
      <rect x="8" y="10" width="64" height="43" rx="7" fill="#fff"/>
      <path d="M8 22h64V17q0-7-7-7H15q-7 0-7 7Z" fill="#ba9df9"/>
      <path d="M16 16h1m6 0h1m6 0h1m-2 45h22m-11-8v8"/>
      <path d="M18 44V34m8 10V29m8 15v-7" stroke="#8355d4" strokeWidth="5"/>
      <circle cx="54" cy="37" r="10" fill="#ffd964"/>
      <path d="M54 27v10h10" fill="#ff8675"/>
    </>
  ),
  Media: (
    <>
      <rect x="8" y="19" width="51" height="40" rx="7" fill="#ff8bbb"/>
      <path d="M8 30h51M18 20l-4 9m17-9-4 9m17-9-4 9m13-9-4 9"/>
      <path d="M27 37v15l14-8Z" fill="white"/>
      <path d="M56 42V12l14-5v10l-14 5" fill="#ffdc68"/>
      <ellipse cx="50" cy="43" rx="8" ry="6" fill="#ffdc68"/>
    </>
  ),
  Lainnya: (
    <>
      <path d="M27 20V15q0-6 6-6h14q6 0 6 6v5" strokeWidth="5"/>
      <rect x="9" y="19" width="62" height="39" rx="7" fill="#ff994b"/>
      <path d="M9 28q0 11 31 11t31-11" fill="#ffd55b"/>
      <rect x="34" y="33" width="12" height="13" rx="3" fill="white"/>
      <path d="M16 5q0 8 8 9-8 0-8 9 0-9-8-9 8-1 8-9Z" fill="#ffdf64"/>
    </>
  ),
  Engineering: (
    <>
      <path d="M13 57 53 9v48Zm17-9h14V31Z" fill="#ffce4f" fillRule="evenodd"/>
      <path d="M22 55v-4m13 5v-4m10 4v-4"/>
      <path d="M51 35 29 13l-9-4-6 6 5 9 22 21a15 15 0 0 0 20 17L50 51l9-9 11 11a15 15 0 0 0-19-18Z" fill="#8bbaf1"/>
      <path d="M25 20l15 15" stroke="white"/>
    </>
  ),
  Kesehatan: (
    <>
      <path d="M39 61C-22 20 23-9 39 18 56-9 99 21 39 61Z" fill="#ff8493"/>
      <path d="M16 35h13l6-11 8 22 5-11h14" stroke="white" strokeWidth="4"/>
      <path d="M63 4v14m-7-7h14" strokeWidth="5"/>
    </>
  ),
  Keuangan: (
    <>
      <path d="M12 29V21q0-6 7-7L52 6q5-1 6 5l2 15" fill="#61d4a4"/>
      <rect x="12" y="21" width="54" height="39" rx="7" fill="#56c9b6"/>
      <path d="M20 28h35" stroke="white"/>
      <rect x="44" y="34" width="26" height="16" rx="5" fill="#fff"/>
      <circle cx="52" cy="42" r="2" fill="#242447"/>
      <circle cx="59" cy="16" r="12" fill="#ffce47"/>
      <path d="M59 11v10"/>
    </>
  ),
  Pendidikan: (
    <>
      <path d="M10 50q0-8 8-8h46v17H18q-8 0-8-9Z" fill="#fff"/>
      <path d="M64 42H18q-8 0-8 8t8 9h46" stroke="#596fd4" strokeWidth="5"/>
      <path d="M20 24v11q19 14 38 0V24" fill="#9aaaff"/>
      <path d="m6 20 33-14 33 14-33 14z" fill="#8895ff"/>
      <path d="M39 20h29v17" strokeWidth="2"/>
      <path d="m64 45 4-12 5 12Z" fill="#ffd34d"/>
    </>
  ),
};

export type Category = keyof typeof illustrations;

export function CategoryArt({ category }: { category: Category }) {
  return (
    <svg className="category-art" viewBox="0 0 80 68" fill="none" stroke="#252746"
      strokeWidth={3} strokeLinejoin="round" strokeLinecap="round" aria-hidden="true">
      {illustrations[category]}
    </svg>
  );
}
