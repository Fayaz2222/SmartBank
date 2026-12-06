import BankIcon from "./BankIcon";
import { useContext } from "react";
import { NavigationContext } from "../lib/navigation";

export default function DrawerClose() {
  const { setOpen } = useContext(NavigationContext);
  return <button type="button" className="drawer-close" onClick={() => setOpen(false)} aria-label="Close navigation"><BankIcon name="close"/> Close menu</button>;
}
