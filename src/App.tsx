import '@lark-base-open/js-sdk/dist/style/dashboard.css';
import './App.scss';
import './locales/i18n';
import { useTheme } from './hooks';
import MarkdownRenderer from './components/MarkdownRenderer';


export default function App() {
  const { bgColor } = useTheme();
  return <MarkdownRenderer bgColor={bgColor}/>
}