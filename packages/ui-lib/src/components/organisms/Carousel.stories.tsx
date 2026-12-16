import type { Meta, StoryObj } from '@storybook/react';

import {
  Carousel,
  CarouselContent,
  CarouselItem,
  CarouselNext,
  CarouselPrevious,
} from './Carousel';

const meta = {
  title: 'Organisms/Carousel',
  component: Carousel,
  tags: ['autodocs'],
  parameters: {
    docs: {
      description: {
        component:
          'Embla-powered carousel primitives based on the shadcn Carousel. Supports `horizontal` and `vertical` orientation, optional slide `spacing`, and a `fade` edge mask on `CarouselContent`. See [official documentation](https://ui.shadcn.com/docs/components/carousel).',
      },
    },
  },
} satisfies Meta<typeof Carousel>;

export default meta;
type Story = StoryObj<typeof meta>;

const slides = ['One', 'Two', 'Three', 'Four', 'Five'];

function Slide({ label }: { label: string }) {
  return (
    <div className="flex h-40 items-center justify-center rounded-lg border bg-card text-card-foreground">
      {label}
    </div>
  );
}

export const Default: Story = {
  render: () => (
    <div className="px-14 py-4">
      <Carousel className="w-full max-w-xs" opts={{ align: 'start' }}>
        <CarouselContent>
          {slides.map((slide) => (
            <CarouselItem key={slide}>
              <Slide label={slide} />
            </CarouselItem>
          ))}
        </CarouselContent>
        <CarouselPrevious />
        <CarouselNext />
      </Carousel>
    </div>
  ),
};

export const WithoutSpacing: Story = {
  render: () => (
    <div className="px-14 py-4">
      <Carousel
        spacing={false}
        className="w-full max-w-xs overflow-hidden rounded-lg"
        opts={{ align: 'start' }}
      >
        <CarouselContent>
          {slides.map((slide) => (
            <CarouselItem key={slide}>
              <div className="flex h-40 items-center justify-center bg-muted text-muted-foreground">
                {slide}
              </div>
            </CarouselItem>
          ))}
        </CarouselContent>
        <CarouselPrevious />
        <CarouselNext />
      </Carousel>
    </div>
  ),
};

export const Vertical: Story = {
  render: () => (
    <div className="flex justify-center px-4 py-14">
      <Carousel
        orientation="vertical"
        className="w-full max-w-xs"
        opts={{ align: 'start' }}
      >
        <CarouselContent viewportClassName="h-[240px]" className="h-full">
          {slides.map((slide) => (
            <CarouselItem key={slide}>
              <div className="flex h-full items-center justify-center rounded-lg border bg-card text-card-foreground">
                {slide}
              </div>
            </CarouselItem>
          ))}
        </CarouselContent>
        <CarouselPrevious />
        <CarouselNext />
      </Carousel>
    </div>
  ),
};
