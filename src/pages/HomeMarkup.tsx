/** Hand-maintained React composition of the homepage sections. */
import { HomeHeaderSection } from './home/HomeHeaderSection';
import { HeroSection } from './home/HeroSection';
import { AboutSection } from './home/AboutSection';
import { WhySection } from './home/WhySection';
import { CatalogSection } from './home/CatalogSection';
import { ProductSection } from './home/ProductSection';
import { TestimonialsSection } from './home/TestimonialsSection';
import { HowItWorksSection } from './home/HowItWorksSection';
import { FaqSection } from './home/FaqSection';
import { HiddenSection } from './home/HiddenSection';
import { FooterSection } from './home/FooterSection';

export function HomeMarkup({ rewrite }: { rewrite: (value: string) => string }) {
  return (
    <>
      {"\t\t"}
      <div data-elementor-type={"wp-page"} data-elementor-id={"80785"} className={"elementor elementor-80785"} data-elementor-settings={"{\"ha_cmc_init_switcher\":\"no\"}"} data-elementor-post-type={"page"}>
      {"\r\n\t\t\t\t"}
      <HomeHeaderSection rewrite={rewrite} />
      {"\r\n\t\t"}
      <HeroSection rewrite={rewrite} />
      {"\r\n\t\t"}
      <AboutSection rewrite={rewrite} />
      {"\r\n\t\t"}
      <WhySection rewrite={rewrite} />
      {"\r\n\t\t"}
      <CatalogSection rewrite={rewrite} />
      {"\r\n\t\t"}
      <ProductSection rewrite={rewrite} />
      {"\r\n\t\t"}
      <TestimonialsSection rewrite={rewrite} />
      {"\r\n\t\t"}
      <HowItWorksSection rewrite={rewrite} />
      {"\r\n\t\t"}
      <FaqSection rewrite={rewrite} />
      {"\r\n\t\t"}
      <HiddenSection rewrite={rewrite} />
      {"\r\n\t\t"}
      <FooterSection rewrite={rewrite} />
      {"\r\n\t\t\t\t"}
      </div>
      {"\r\n\t\t"}
    </>
  );
}
