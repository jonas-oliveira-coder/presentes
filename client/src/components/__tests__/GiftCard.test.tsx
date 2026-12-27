import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { GiftCard } from '../GiftCard';
import type { Gift } from '../../api/client';

const baseGift: Gift = {
  id: 'g1',
  title: 'Cafeteira Elétrica',
  description: 'Café quentinho todo dia',
  priceCents: 14990,
  imageUrl: null,
  productUrl: 'https://shopee.com.br/cafeteira?uls_trackid=xyz',
  store: 'SHOPEE',
  category: 'Cozinha',
  quantity: 1,
  isActive: true,
  occupiedQuantity: 0,
  availableQuantity: 1,
  createdAt: new Date().toISOString(),
};

describe('GiftCard', () => {
  it('renders title, formatted BRL price, store badge and preserves affiliate URL', () => {
    render(<GiftCard gift={baseGift} onSelect={vi.fn()} />);

    expect(screen.getByText('Cafeteira Elétrica')).toBeInTheDocument();
    expect(screen.getByText(/R\$\s*149,90/)).toBeInTheDocument();
    expect(screen.getByText('Shopee')).toBeInTheDocument();
    const link = screen.getByRole('link', { name: /Ver produto na Shopee/i });
    expect(link).toHaveAttribute('href', baseGift.productUrl);
  });

  it('disables gift button when availableQuantity is 0', () => {
    render(
      <GiftCard gift={{ ...baseGift, availableQuantity: 0, occupiedQuantity: 1 }} onSelect={vi.fn()} />,
    );

    expect(screen.getByText('Já presenteado')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Indisponível' })).toBeDisabled();
  });
});
