import {BrowserRouter,Routes,Route} from 'react-router-dom';import {Layout} from '../components/Layout';import {Heading} from '../components/UI';import {applyTheme} from '../lib/theme';
import {GuestSettings,readGuest} from './GuestSettings';
applyTheme(readGuest());
export function App(){return <BrowserRouter><Routes><Route element={<Layout/>}>{['Home','Plan','Exercises','Progress','Settings'].map((page,i)=><Route key={page} path={i?'/'+page.toLowerCase():'/'} element={page==='Settings'?<GuestSettings/>:<Heading title={page}/>}/>)}</Route></Routes></BrowserRouter>}
