import Image from "next/image";

const BASE = process.env.NEXT_PUBLIC_ITB_BASE_PATH === "/itb-designer" ? "/itb-designer" : "";

export default function RpmBrand() {
  return <a className="rpm-brand" href="https://rpmcustom.pl/" aria-label="RPM Custom — strona główna">
    <Image unoptimized src={BASE + "/rpm-logo.png"} alt="RPM Custom — Exhaust & Intake Solutions" width={2048} height={701} priority/>
  </a>;
}
