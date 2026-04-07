import { Building2 } from 'lucide-react';

const Logo = () => {
  return (
    <div className="flex items-center gap-2">
      <Building2 className="h-8 w-8 text-primary" />
      <h1 className="text-2xl font-bold text-primary tracking-tight">
        HealthBoy Reports
      </h1>
    </div>
  );
};

export default Logo;
