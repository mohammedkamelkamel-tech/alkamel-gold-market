import React from 'react';
import {
  Home,
  Globe,
  MapPin,
  Store,
  Sparkles,
  CandlestickChart,
  Activity,
  Layers,
  TrendingUp,
  Newspaper,
  CalendarDays,
  Bell,
  Bookmark,
  Calculator,
  History,
  BadgeCheck,
  FlaskConical,
  Settings,
  LayoutGrid,
  ArrowLeftRight,
} from 'lucide-react';
import type { ActiveRoute } from '../data/sections';

interface SectionIconProps {
  id: ActiveRoute;
  className?: string;
}

export const SectionIcon: React.FC<SectionIconProps> = ({
  id,
  className = 'w-5 h-5',
}) => {
  switch (id) {
    case 'home':
      return <Home className={className} />;
    case 'global_gold':
      return <Globe className={className} />;
    case 'local_gold_sanaa':
      return <MapPin className={className} />;
    case 'sanaa_direct':
      return <Store className={className} />;
    case 'smart_analysis':
      return <Sparkles className={className} />;
    case 'charts':
      return <CandlestickChart className={className} />;
    case 'technical_indicators':
      return <Activity className={className} />;
    case 'support_resistance':
      return <Layers className={className} />;
    case 'market_forecasts':
      return <TrendingUp className={className} />;
    case 'news':
      return <Newspaper className={className} />;
    case 'economic_calendar':
      return <CalendarDays className={className} />;
    case 'alerts':
      return <Bell className={className} />;
    case 'watchlist':
      return <Bookmark className={className} />;
    case 'gold_calculator':
      return <Calculator className={className} />;
    case 'forecast_history':
      return <History className={className} />;
    case 'analysis_accuracy':
      return <BadgeCheck className={className} />;
    case 'strategy_backtest':
      return <FlaskConical className={className} />;
    case 'settings':
      return <Settings className={className} />;
    case 'more_hub':
      return <LayoutGrid className={className} />;
    case 'global_vs_local':
      return <ArrowLeftRight className={className} />;
  }
};
