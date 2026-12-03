import { Body, Controller, Get, Post, Query, Res, UseGuards } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ApiBearerAuth, ApiOperation, ApiProperty, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { BillingPeriod, Role, SubscriptionPlan } from '@prisma/client';
import { Roles } from '../auth/decorators/auth.decorators';
import { RolesGuard } from '../auth/guards/roles.guard';
import { IsEnum, IsString, Length } from 'class-validator';
import type { Response } from 'express';
import { AuthenticatedUser, CurrentUser } from '../auth/decorators/auth.decorators';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { BillingService } from './billing.service';

export class CheckoutDto {
  @ApiProperty({ enum: SubscriptionPlan })
  @IsEnum(SubscriptionPlan)
  plan!: SubscriptionPlan;

  @ApiProperty({ enum: BillingPeriod })
  @IsEnum(BillingPeriod)
  period!: BillingPeriod;
}

class WebhookQuery {
  @IsString()
  @Length(6, 64)
  payment_ref!: string;
}

@ApiTags('Billing')
@Controller('billing')
export class BillingController {
  constructor(
    private readonly billing: BillingService,
    private readonly config: ConfigService,
  ) {}

  @Get('plans')
  @ApiOperation({ summary: 'Public plan catalog (limits, price hypotheses, whether it can be bought now)' })
  plans() {
    return this.billing.listPlans();
  }

  @Get('usage')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @ApiOperation({ summary: 'Current plan and AI usage for this month' })
  usage(@CurrentUser() user: AuthenticatedUser) {
    return this.billing.usage(user.id);
  }

  @Get('payments')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @ApiOperation({ summary: 'My payment history' })
  payments(@CurrentUser() user: AuthenticatedUser) {
    return this.billing.listPayments(user.id);
  }

  @Post('checkout')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @Throttle({ default: { limit: 5, ttl: 60000 } })
  @ApiOperation({ summary: 'Start a Konnect payment; returns the hosted payment page URL' })
  checkout(@CurrentUser() user: AuthenticatedUser, @Body() dto: CheckoutDto) {
    return this.billing.checkout(user.id, dto.plan, dto.period);
  }

  @Get('admin/attention')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.ADMIN)
  @ApiOperation({ summary: 'Admin: pending (>1 h) and failed payments' })
  attention() {
    return this.billing.attention();
  }

  @Post('admin/recheck')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.ADMIN)
  @Throttle({ default: { limit: 3, ttl: 60000 } })
  @ApiOperation({ summary: 'Admin: ask Konnect again about pending payments' })
  recheck() {
    return this.billing.recheckPending();
  }

  /** Konnect calls this (and redirects the payer here) after each status change. */
  @Get('konnect/webhook')
  @Throttle({ default: { limit: 30, ttl: 60000 } })
  @ApiOperation({ summary: 'Konnect payment webhook (re-checks status with Konnect, then redirects)' })
  async konnectWebhook(@Query() q: WebhookQuery, @Res() res: Response) {
    const app = this.config.get<string>('APP_PUBLIC_URL', 'http://localhost:3000').replace(/\/$/, '');
    let result = 'pending';
    try {
      result = (await this.billing.confirmKonnectPayment(q.payment_ref)).toLowerCase();
    } catch {
      result = 'error';
    }
    res.redirect(302, `${app}/billing?payment=${result}#plan-title`);
  }
}
