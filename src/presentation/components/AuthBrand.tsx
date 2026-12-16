import logo from '../../assets/logo.svg';
import { useT } from '../i18n/useT';

/** Reptor mark and tagline on the sign-in screens: a coach arriving from a link should know where they are (P34.1). */
export const AuthBrand = () => {
  const t = useT();
  return (
    <div className="mb-6 flex flex-col items-center text-center">
      <img src={logo} alt="Reptor" className="mb-3 h-20 w-20" />
      <p className="text-xl font-bold tracking-tight">Reptor</p>
      <p className="text-sm text-muted">{t.auth.tagline}</p>
    </div>
  );
};
