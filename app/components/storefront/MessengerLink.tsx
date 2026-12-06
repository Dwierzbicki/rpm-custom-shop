import type {ReactNode} from 'react';

const messengerUrl = 'https://m.me/RPMCustomPL';

export default function MessengerLink({children, className}: {children: ReactNode; className?: string}) {
 return <a className={className} href={messengerUrl} target="_blank" rel="noopener noreferrer">{children}</a>;
}
