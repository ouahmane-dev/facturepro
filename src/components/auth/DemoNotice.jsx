import Icon from '../ui/Icons';
import { DEMO_MODE } from '../../constants';
import '../../styles/demo.css';

export default function DemoNotice({ children, compact = false }) {
  if (!DEMO_MODE) return null;
  return (
    <div className={`demo-notice ${compact ? 'compact' : ''}`}>
      <Icon name="lock" size={15} />
      <span>{children}</span>
    </div>
  );
}