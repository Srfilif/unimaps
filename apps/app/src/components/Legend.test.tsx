import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import type { Place } from '@unimaps/shared';
import { DEFAULT_LAYERS, useStore } from '../store/useStore';
import Legend from './Legend';

const places: Place[] = [
  { id: 'aula-101', nombre: 'Aula 101', cat: 'academico', emoji: '🎓' },
  { id: 'cafeteria', nombre: 'Cafetería Central', cat: 'comida', emoji: '🍽️' },
];

describe('Legend', () => {
  beforeEach(() => {
    useStore.setState({
      campusPlaces: places,
      layers: { ...DEFAULT_LAYERS },
      legendVisible: true,
    });
  });

  it('renders only the categories that exist on the active campus', () => {
    render(<Legend />);

    expect(screen.getByText('Académico')).toBeInTheDocument();
    expect(screen.getByText('Comida')).toBeInTheDocument();
    expect(screen.queryByText('Deporte')).not.toBeInTheDocument();
  });

  it('shows how many places each category contains', () => {
    render(<Legend />);

    expect(screen.getAllByText('1')).toHaveLength(2);
  });

  it('toggles a layer when its row is clicked', () => {
    render(<Legend />);

    fireEvent.click(screen.getByText('Académico'));

    expect(useStore.getState().layers.academico).toBe(false);
  });
});
