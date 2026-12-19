// A page that draws its own, fuller path ("Home > Contractors > Tamil Nadu > Chennai") hides the plain one the layout builds from the address, which would read "Tamil nadu".
// The page's own path is the nav marked data-own-crumbs.
export default function HideSiteCrumbs() {
  return <style>{`nav[aria-label="Breadcrumb"]:not([data-own-crumbs]){display:none}`}</style>;
}
