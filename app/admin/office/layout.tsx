import type {Metadata,Viewport} from 'next';
export const metadata:Metadata={title:{absolute:'RPM OFFICE'},description:'Prywatny organizer warsztatu RPM Custom',manifest:'/rpm-office.webmanifest',applicationName:'RPM OFFICE',appleWebApp:{capable:true,title:'RPM OFFICE',statusBarStyle:'black'},icons:{icon:'/office-assets/icon/192?v=2',apple:'/office-assets/icon/180?v=2'},robots:{index:false,follow:false}};
export const viewport:Viewport={themeColor:'#101216',width:'device-width',initialScale:1,viewportFit:'cover'};
export default function OfficeLayout({children}:{children:React.ReactNode}){return <>{children}</>}
